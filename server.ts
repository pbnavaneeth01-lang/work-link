/**
 * @file server.ts
 * @description Express full-stack server entry point.
 * Serves authenticated, rate-limited AI endpoints (Gemini Chat, Search Grounding, Maps Grounding,
 * Speech Transcription, Voice Command routing, Batch Translation, Reverse Geocoding),
 * mounts the Live API WebSocket bridge on `/api/live`, and delegates frontend rendering
 * to Vite in development or `dist/` in production.
 */

import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { voiceCommandController } from './src/server/controllers/VoiceCommandController.ts';
import { geminiHubController } from './src/server/controllers/GeminiHubController.ts';
import { reviewController } from './src/server/controllers/ReviewController.ts';
import { attachLiveVoiceGateway } from './src/server/ws/LiveVoiceGateway.ts';
import { WORKLINK_MODELS, verifyAvailableModelsAtStartup } from './src/server/lib/geminiClient.ts';
import {
  requireFirebaseAuth,
  aiRateLimiter,
  type AuthenticatedRequest,
} from './src/server/middleware/authMiddleware.ts';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

interface GeocodeCacheEntry {
  addressName: string;
  expiresAt: number;
}

const reverseGeocodeCache = new Map<string, GeocodeCacheEntry>();
let lastUpstreamGeocodeMs = 0;

async function handleReverseGeocode(req: Request, res: Response): Promise<void> {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    return;
  }

  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const now = Date.now();
  const cached = reverseGeocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    res.json({ addressName: cached.addressName, cached: true });
    return;
  }

  if (now - lastUpstreamGeocodeMs < 1000) {
    res.json({ addressName: `GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`, throttled: true });
    return;
  }
  lastUpstreamGeocodeMs = now;

  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  if (mapsKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const gRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(mapsKey)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (gRes.ok) {
        const gData = (await gRes.json()) as {
          results?: Array<{
            formatted_address?: string;
            address_components?: Array<{ long_name?: string; types?: string[] }>;
          }>;
        };
        const first = gData.results?.[0];
        const locality = first?.address_components?.find(
          (c) => c.types?.includes('sublocality_level_1') || c.types?.includes('locality')
        )?.long_name;
        const city = first?.address_components?.find(
          (c) => c.types?.includes('administrative_area_level_2') || c.types?.includes('locality')
        )?.long_name;
        const label =
          locality && city && locality !== city
            ? `${locality}, ${city}`
            : locality || first?.formatted_address;
        if (label) {
          reverseGeocodeCache.set(cacheKey, { addressName: label, expiresAt: now + 3600_000 });
          res.json({ addressName: label });
          return;
        }
      }
    } catch {
      // Fall through to Nominatim
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      {
        headers: {
          'User-Agent': 'WorkLink-CampusProject/1.0',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (nomRes.ok) {
      const data = (await nomRes.json()) as {
        address?: {
          suburb?: string;
          neighbourhood?: string;
          city?: string;
          town?: string;
          state_district?: string;
          state?: string;
        };
      };
      const area =
        data.address?.suburb ||
        data.address?.neighbourhood ||
        data.address?.city ||
        data.address?.town ||
        data.address?.state_district;
      const suffix = data.address?.city || data.address?.state || '';
      const label = area
        ? `${area}${suffix && suffix !== area ? `, ${suffix}` : ''}`
        : `GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      reverseGeocodeCache.set(cacheKey, { addressName: label, expiresAt: now + 3600_000 });
      res.json({ addressName: label });
      return;
    }
  } catch {
    // Return coordinate fallback cleanly
  }

  res.json({ addressName: `GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}` });
}

async function createServer(): Promise<void> {
  const app = express();

  const allowedOrigins = new Set<string>(
    [process.env.APP_URL, 'http://localhost:3000', 'http://127.0.0.1:3000'].filter(
      (v): v is string => Boolean(v)
    )
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.has(origin) ||
          (!isProd && /^https?:\/\/localhost(:\d+)?$/i.test(origin)) ||
          /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(self)');
    next();
  });

  const smallJson = express.json({ limit: '1mb' });
  const audioJson = express.json({ limit: '10mb' });

  // Health & safe public runtime configuration (never returns server secrets like GEMINI_API_KEY)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'WorkLink Full-Stack Node.js + Gemini + Firebase + Maps Server',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      mapsConfigured: Boolean(
        process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY
      ),
      models: WORKLINK_MODELS,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config/public', (_req, res) => {
    res.json({
      googleMapsApiKey:
        process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '',
    });
  });

  // Protected geocoding proxy (authenticated & cached)
  app.get('/api/geocode/reverse', requireFirebaseAuth, aiRateLimiter, (req, res) =>
    void handleReverseGeocode(req, res)
  );

  // Protected voice commands & localization routes
  app.post('/api/voice-command', requireFirebaseAuth, aiRateLimiter, smallJson, (req, res) =>
    voiceCommandController.handleVoiceCommand(req, res)
  );
  app.post('/api/voice-audio', requireFirebaseAuth, aiRateLimiter, audioJson, (req, res) =>
    voiceCommandController.handleVoiceAudio(req, res)
  );
  app.post('/api/translate-batch', requireFirebaseAuth, aiRateLimiter, smallJson, (req, res) =>
    voiceCommandController.handleTranslateBatch(req, res)
  );

  // Protected Gemini AI Hub routes
  app.post('/api/ai/chat', requireFirebaseAuth, aiRateLimiter, smallJson, (req, res) =>
    geminiHubController.handleChat(req, res)
  );
  app.post('/api/ai/search-grounding', requireFirebaseAuth, aiRateLimiter, smallJson, (req, res) =>
    geminiHubController.handleSearchGrounding(req, res)
  );
  app.post('/api/ai/maps-grounding', requireFirebaseAuth, aiRateLimiter, smallJson, (req, res) =>
    geminiHubController.handleMapsGrounding(req, res)
  );
  app.post('/api/ai/transcribe', requireFirebaseAuth, aiRateLimiter, audioJson, (req, res) =>
    geminiHubController.handleTranscribe(req, res)
  );

  // Proof-image review validation & admin moderation decision routes
  app.post('/api/reviews/validate', requireFirebaseAuth, aiRateLimiter, smallJson, (req, res) =>
    void reviewController.handleValidateReview(req as AuthenticatedRequest, res)
  );
  app.post(
    '/api/admin/reviews/:reviewId/decision',
    requireFirebaseAuth,
    aiRateLimiter,
    smallJson,
    (req, res) => void reviewController.handleAdminReviewDecision(req as AuthenticatedRequest, res)
  );

  // Clean JSON 404 for unmatched /api/* routes
  app.all(/^\/api(\/|$)/, (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    app.use(express.static(path.resolve(process.cwd(), 'public')));
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.K_SERVICE) ||
      Boolean(process.env.APP_URL && !process.env.APP_URL.includes('localhost'));
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        plugins: disableHmr
          ? [
              {
                name: 'worklink-disable-hmr-ws',
                enforce: 'post' as const,
                transform(code: string, id: string) {
                  const normalizedId = id.replace(/\\/g, '/').split('?')[0];
                  if (normalizedId.endsWith('/vite/dist/client/client.mjs')) {
                    const updated = code.replace(
                      /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                      'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
                    );
                    if (updated !== code) {
                      return { code: updated, map: null };
                    }
                  }
                  return null;
                },
              },
            ]
          : undefined,
        server: {
          middlewareMode: true,
          hmr: disableHmr ? false : undefined,
          ws: disableHmr ? false : undefined,
        },
        appType: 'spa',
      })
    );
    app.use((req, res, next) => {
      vitePromise.then((vite) => vite.middlewares(req, res, next)).catch(next);
    });
  }

  // Global error handler — never expose internal stack traces in production
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('Server middleware error:', message);
    res.status(500).json({
      error: 'Internal server error',
      ...(isProd ? {} : { details: message }),
    });
  });

  const portArgIdx = process.argv.indexOf('--port');
  const cliPortRaw = portArgIdx !== -1 ? process.argv[portArgIdx + 1] : undefined;
  const cliPort = cliPortRaw ? Number(cliPortRaw) : NaN;
  const hostArgIdx = process.argv.indexOf('--host');
  const cliHost = hostArgIdx !== -1 ? process.argv[hostArgIdx + 1] : undefined;

  const envPort = Number(process.env.APP_PORT || process.env.PORT);
  const port =
    Number.isFinite(cliPort) && cliPort > 0
      ? cliPort
      : Number.isFinite(envPort) && envPort > 0 && (isProd || envPort !== 8080)
        ? envPort
        : 3000;
  const host = cliHost || '0.0.0.0';

  const httpServer = app.listen(port, host, () => {
    console.log(`Server running at http://localhost:${port}`);
    void verifyAvailableModelsAtStartup();
  });

  attachLiveVoiceGateway(httpServer);
}

createServer();
