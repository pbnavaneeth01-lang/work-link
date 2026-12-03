/**
 * @file GeminiHubController.ts
 * @description Validated Express HTTP controller exposing WorkLink's Gemini AI Hub endpoints:
 *  - POST /api/ai/chat
 *  - POST /api/ai/search-grounding
 *  - POST /api/ai/maps-grounding
 *  - POST /api/ai/transcribe
 */

import type { Request, Response } from 'express';
import { geminiHubService, type ChatTurnInput } from '../services/GeminiHubService.ts';
import type { AIChatMode } from '../../types.ts';

const ALLOWED_MODES = new Set<AIChatMode>(['general', 'deep', 'fast', 'search', 'maps']);

function formatUpstreamError(err: unknown, fallbackLabel: string): { status: number; details: string } {
  const raw = err instanceof Error ? err.message : fallbackLabel;
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      details: 'Gemini free-tier quota limit reached momentarily — please wait a few seconds or switch chat mode.',
    };
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      details: 'Gemini model is experiencing high demand right now — please retry in a moment.',
    };
  }
  return {
    status: 500,
    details:
      process.env.NODE_ENV === 'production' ? 'Upstream AI service temporarily unavailable.' : raw,
  };
}

export class GeminiHubController {
  public async handleChat(req: Request, res: Response): Promise<Response | void> {
    const body = (req.body ?? {}) as {
      messages?: ChatTurnInput[];
      mode?: AIChatMode;
      portalMode?: 'worker' | 'employer';
      language?: string;
      city?: string;
      lat?: number;
      lng?: number;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    const mode: AIChatMode =
      body.mode && ALLOWED_MODES.has(body.mode) ? body.mode : 'general';

    try {
      const result = await geminiHubService.runMultiTurnChat({
        messages: body.messages,
        mode,
        portalMode: body.portalMode,
        language: body.language,
        city: body.city,
        lat: typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : undefined,
        lng: typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : undefined,
      });
      return res.json(result);
    } catch (err: unknown) {
      const mapped = formatUpstreamError(err, 'Unknown chat error');
      const logFn = mapped.status === 500 ? console.error : console.warn;
      logFn('Gemini chat notice:', mapped.details);
      return res.status(mapped.status).json({ error: 'AI chat failed', details: mapped.details });
    }
  }

  public async handleSearchGrounding(req: Request, res: Response): Promise<Response | void> {
    const body = (req.body ?? {}) as {
      query?: string;
      city?: string;
      language?: string;
    };

    if (!body.query || typeof body.query !== 'string' || !body.query.trim()) {
      return res.status(400).json({ error: 'query string is required' });
    }

    try {
      const result = await geminiHubService.searchGroundedQuery(
        body.query.trim().slice(0, 1000),
        body.city || 'Mumbai',
        body.language || 'en'
      );
      return res.json(result);
    } catch (err: unknown) {
      const mapped = formatUpstreamError(err, 'Search grounding error');
      const logFn = mapped.status === 500 ? console.error : console.warn;
      logFn('Gemini search grounding notice:', mapped.details);
      return res
        .status(mapped.status)
        .json({ error: 'Google Search grounding failed', details: mapped.details });
    }
  }

  public async handleMapsGrounding(req: Request, res: Response): Promise<Response | void> {
    const body = (req.body ?? {}) as {
      query?: string;
      lat?: number;
      lng?: number;
      areaLabel?: string;
    };

    if (!body.query || typeof body.query !== 'string' || !body.query.trim()) {
      return res.status(400).json({ error: 'query string is required' });
    }

    const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : 19.076;
    const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : 72.8777;

    try {
      const result = await geminiHubService.mapsGroundedQuery(
        body.query.trim().slice(0, 1000),
        lat,
        lng,
        body.areaLabel || 'Worksite Area'
      );
      return res.json(result);
    } catch (err: unknown) {
      const mapped = formatUpstreamError(err, 'Maps grounding error');
      const logFn = mapped.status === 500 ? console.error : console.warn;
      logFn('Gemini maps grounding notice:', mapped.details);
      return res
        .status(mapped.status)
        .json({ error: 'Google Maps grounding failed', details: mapped.details });
    }
  }

  public async handleTranscribe(req: Request, res: Response): Promise<Response | void> {
    const body = (req.body ?? {}) as {
      audioBase64?: string;
      mimeType?: string;
      languageHint?: string;
    };

    if (!body.audioBase64 || typeof body.audioBase64 !== 'string') {
      return res.status(400).json({ error: 'audioBase64 is required' });
    }

    try {
      const result = await geminiHubService.transcribeAudio(
        body.audioBase64,
        body.mimeType || 'audio/webm',
        body.languageHint || 'auto'
      );
      return res.json(result);
    } catch (err: unknown) {
      const mapped = formatUpstreamError(err, 'Transcription error');
      const logFn = mapped.status === 500 ? console.error : console.warn;
      logFn('Gemini transcription notice:', mapped.details);
      return res
        .status(mapped.status)
        .json({ error: 'Audio transcription failed', details: mapped.details });
    }
  }
}

export const geminiHubController = new GeminiHubController();
