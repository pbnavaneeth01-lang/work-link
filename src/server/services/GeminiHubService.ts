/**
 * @file GeminiHubService.ts
 * @description Unified server-side Gemini AI service providing:
 *  - Multi-turn WorkLink Chatbot (gemini-4-hydrogen with automatic gemini-3.1-flash-lite failover)
 *  - Google Search Grounding (googleSearch tool with web source attribution)
 *  - Google Maps Grounding (googleMaps tool + retrievalConfig.latLng with place URIs & snippets)
 *  - Dedicated Speech-to-Text Transcription (gemini-3.5-transcribe)
 */

import { ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import { getGeminiClient, WORKLINK_MODELS } from '../lib/geminiClient.ts';
import type {
  AIChatMode,
  MapsGroundingSource,
  WebGroundingSource,
} from '../../types.ts';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface ChatRequestOptions {
  messages: ChatTurnInput[];
  mode?: AIChatMode;
  portalMode?: 'worker' | 'employer';
  language?: string;
  city?: string;
  lat?: number;
  lng?: number;
}

export interface GroundedAIResponse {
  text: string;
  modelUsed: string;
  mode: AIChatMode;
  webSources: WebGroundingSource[];
  mapSources: MapsGroundingSource[];
}

function buildSystemInstruction(
  portalMode: 'worker' | 'employer',
  language: string,
  city: string
): string {
  const roleContext =
    portalMode === 'employer'
      ? 'The user is a verified Employer hiring daily/shift crews on WorkLink in India (posting shifts, reviewing applicants, releasing instant UPI payouts, checking safety compliance).'
      : 'The user is a Worker searching for nearby daily-wage, warehouse, construction, hospitality, retail, cleaning, delivery, security, or domestic shifts on WorkLink in India.';

  return [
    'You are WorkLink AI, a practical, trustworthy advisor for daily-wage and shift work in India.',
    roleContext,
    `Active city context: ${city || 'Mumbai'}. Preferred reply language code: ${language || 'en'}.`,
    'Reply concisely, clearly, and politely in the user language (or simple Hinglish/English if unclear).',
    'Never ask for or invent sensitive secrets like Aadhaar numbers, OTPs, bank PINs, or private passwords.',
    'When grounded search or Google Maps data is attached, cite exact facts cleanly without fabricating URLs.',
  ].join(' ');
}

function extractGroundingMetadata(response: GenerateContentResponse): {
  webSources: WebGroundingSource[];
  mapSources: MapsGroundingSource[];
} {
  const webSources: WebGroundingSource[] = [];
  const mapSources: MapsGroundingSource[] = [];
  const seenWeb = new Set<string>();
  const seenMaps = new Set<string>();

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  for (const chunk of chunks) {
    if (chunk.web?.uri && !seenWeb.has(chunk.web.uri)) {
      seenWeb.add(chunk.web.uri);
      webSources.push({
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
      });
    }
    if (chunk.maps?.uri && !seenMaps.has(chunk.maps.uri)) {
      seenMaps.add(chunk.maps.uri);
      const snippets = (chunk.maps.placeAnswerSources?.reviewSnippets || [])
        .map((s) => (typeof s === 'string' ? s : (s as { content?: string })?.content || ''))
        .filter(Boolean);
      mapSources.push({
        title: chunk.maps.title || 'View Place on Google Maps',
        uri: chunk.maps.uri,
        placeId: chunk.maps.placeId,
        reviewSnippets: snippets.length > 0 ? snippets : undefined,
      });
    }
  }

  return { webSources, mapSources };
}

function isTransientOrQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|504|429|UNAVAILABLE|DEADLINE_EXCEEDED|RESOURCE_EXHAUSTED|high demand|quota|timeout/i.test(
    msg
  );
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const groundingCache = new Map<string, { expiresAt: number; data: GroundedAIResponse }>();

function getCachedGrounding(key: string): GroundedAIResponse | null {
  const entry = groundingCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    groundingCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedGrounding(key: string, data: GroundedAIResponse): void {
  if (groundingCache.size > 150) {
    const oldestKey = groundingCache.keys().next().value;
    if (oldestKey) groundingCache.delete(oldestKey);
  }
  groundingCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

interface PlacesTextSearchResult {
  places?: Array<{
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    googleMapsUri?: string;
    rating?: number;
    userRatingCount?: number;
  }>;
}

/**
 * Queries Google Maps Places API (New) server-side as a real, ToS-compliant fallback
 * when Gemini's `googleMaps` grounding tool encounters free-tier quota throttling.
 */
async function queryGooglePlacesFallback(
  query: string,
  lat: number,
  lng: number,
  areaLabel: string
): Promise<GroundedAIResponse | null> {
  const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;

  const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.rating,places.userRatingCount',
    },
    body: JSON.stringify({
      textQuery: `${query} near ${areaLabel}`,
      pageSize: 6,
      locationBias: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 5000,
        },
      },
    }),
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as PlacesTextSearchResult;
  const places = payload.places || [];
  if (places.length === 0) return null;

  const mapSources: MapsGroundingSource[] = places
    .filter((p) => Boolean(p.displayName?.text))
    .map((p) => {
      const title = p.displayName?.text || 'Nearby Place';
      const ratingNote =
        typeof p.rating === 'number'
          ? `Rated ${p.rating}★ (${p.userRatingCount || 0} reviews) · ${p.formattedAddress || ''}`
          : p.formattedAddress || '';
      return {
        title,
        uri:
          p.googleMapsUri ||
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(title)}`,
        placeId: p.id,
        reviewSnippets: ratingNote ? [ratingNote] : undefined,
      };
    });

  const lines = mapSources.map(
    (src, i) => `${i + 1}. **${src.title}**${src.reviewSnippets?.[0] ? ` — ${src.reviewSnippets[0]}` : ''}`
  );

  return {
    text: `Live Google Maps Places near **${areaLabel}**:\n\n${lines.join('\n')}`,
    modelUsed: 'google-places-api-new',
    mode: 'maps',
    webSources: [],
    mapSources,
  };
}

export class GeminiHubService {
  /**
   * Executes a multi-turn WorkLink conversation across general, deep-thinking,
   * fast-lite, Google Search grounded, or Google Maps grounded modes,
   * falling back cleanly from gemini-4-hydrogen to gemini-3.1-flash-lite on 503/429.
   */
  public async runMultiTurnChat(opts: ChatRequestOptions): Promise<GroundedAIResponse> {
    const ai = getGeminiClient();
    const mode: AIChatMode = opts.mode || 'general';
    const portalMode = opts.portalMode === 'employer' ? 'employer' : 'worker';
    const language = opts.language || 'en';
    const city = opts.city || 'Mumbai';

    const sanitizedHistory = opts.messages
      .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
      .slice(-20);

    if (sanitizedHistory.length === 0) {
      throw new Error('At least one non-empty message is required.');
    }

    const latestUserMsg = sanitizedHistory[sanitizedHistory.length - 1];
    const priorHistory = sanitizedHistory.slice(0, -1).map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    const primaryModel =
      mode === 'fast' ? WORKLINK_MODELS.FAST_CHAT : WORKLINK_MODELS.PRIMARY_CHAT;

    const systemInstruction = buildSystemInstruction(portalMode, language, city);

    const buildConfig = (targetModel: string): Record<string, unknown> => {
      const cfg: Record<string, unknown> = { systemInstruction };
      if (targetModel === WORKLINK_MODELS.PRIMARY_CHAT) {
        if (mode === 'deep') {
          cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
        } else if (mode === 'general') {
          cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
        }
      }
      if (mode === 'search') {
        cfg.tools = [{ googleSearch: {} }];
      } else if (mode === 'maps') {
        // Google Maps Grounding: NO responseMimeType/responseSchema, NEVER combined with googleSearch
        cfg.tools = [{ googleMaps: {} }];
        if (typeof opts.lat === 'number' && typeof opts.lng === 'number') {
          cfg.toolConfig = {
            retrievalConfig: {
              latLng: { latitude: opts.lat, longitude: opts.lng },
            },
          };
        }
      }
      return cfg;
    };

    const executeTurn = async (modelToUse: string): Promise<GroundedAIResponse> => {
      const chat = ai.chats.create({
        model: modelToUse,
        history: priorHistory,
        config: buildConfig(modelToUse),
      });
      const response = await chat.sendMessage({
        message: latestUserMsg.text,
      });
      const { webSources, mapSources } = extractGroundingMetadata(response);
      return {
        text: (response.text || '').trim() || 'I checked that for you, please see the details above.',
        modelUsed: modelToUse,
        mode,
        webSources,
        mapSources,
      };
    };

    try {
      return await executeTurn(primaryModel);
    } catch (primaryErr) {
      if (primaryModel !== WORKLINK_MODELS.FAST_CHAT && isTransientOrQuotaError(primaryErr)) {
        console.warn(`Failover ${primaryModel} -> ${WORKLINK_MODELS.FAST_CHAT}:`, primaryErr);
        try {
          return await executeTurn(WORKLINK_MODELS.FAST_CHAT);
        } catch (fallbackErr) {
          if (mode === 'maps' && isTransientOrQuotaError(fallbackErr)) {
            const placesFallback = await queryGooglePlacesFallback(
              latestUserMsg.text,
              typeof opts.lat === 'number' ? opts.lat : 19.076,
              typeof opts.lng === 'number' ? opts.lng : 72.8777,
              city
            );
            if (placesFallback) return placesFallback;
          }
          throw fallbackErr;
        }
      }
      if (mode === 'maps' && isTransientOrQuotaError(primaryErr)) {
        const placesFallback = await queryGooglePlacesFallback(
          latestUserMsg.text,
          typeof opts.lat === 'number' ? opts.lat : 19.076,
          typeof opts.lng === 'number' ? opts.lng : 72.8777,
          city
        );
        if (placesFallback) return placesFallback;
      }
      throw primaryErr;
    }
  }

  /**
   * Dedicated Google Search Grounding endpoint for real-time minimum wages,
   * state labor rules, eKYC/UPI safety updates, and local shift demand.
   */
  public async searchGroundedQuery(
    query: string,
    city = 'Mumbai',
    language = 'en'
  ): Promise<GroundedAIResponse> {
    const cacheKey = `search:${city.toLowerCase()}:${language}:${query.toLowerCase()}`;
    const cached = getCachedGrounding(cacheKey);
    if (cached) return cached;

    const ai = getGeminiClient();
    const runSearch = async (model: string) => {
      const response = await ai.models.generateContent({
        model,
        contents: `Context: WorkLink India worker/employer portal (${city}, preferred language: ${language}).\nQuestion: ${query}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            'Provide accurate, up-to-date answers grounded in web search results for India labor, daily wages, commuting, and workplace safety. Keep it concise and practical.',
        },
      });
      const { webSources, mapSources } = extractGroundingMetadata(response);
      return {
        text: (response.text || '').trim(),
        modelUsed: model,
        mode: 'search' as AIChatMode,
        webSources,
        mapSources,
      };
    };

    try {
      const res = await runSearch(WORKLINK_MODELS.PRIMARY_CHAT);
      setCachedGrounding(cacheKey, res);
      return res;
    } catch (err) {
      if (isTransientOrQuotaError(err)) {
        const res = await runSearch(WORKLINK_MODELS.FAST_CHAT);
        setCachedGrounding(cacheKey, res);
        return res;
      }
      throw err;
    }
  }

  /**
   * Dedicated Google Maps Grounding endpoint for discovering transit hubs,
   * safety-gear/hardware stores, hospitals, police posts, and ATMs near a worksite.
   * Includes a 15-minute response cache and Google Places API (New) fallback on Gemini 429/503.
   * Strictly omits responseMimeType/responseSchema and never combines with googleSearch.
   */
  public async mapsGroundedQuery(
    query: string,
    lat = 19.076,
    lng = 72.8777,
    areaLabel = 'Job Site'
  ): Promise<GroundedAIResponse> {
    const cacheKey = `maps:${lat.toFixed(2)}:${lng.toFixed(2)}:${query.toLowerCase()}`;
    const cached = getCachedGrounding(cacheKey);
    if (cached) return cached;

    const ai = getGeminiClient();
    const runMaps = async (model: string) => {
      const response = await ai.models.generateContent({
        model,
        contents: `Near ${areaLabel} (${lat.toFixed(5)}, ${lng.toFixed(5)}), help a worker or site supervisor with: ${query}`,
        config: {
          tools: [{ googleMaps: {} }],
          toolConfig: {
            retrievalConfig: {
              latLng: { latitude: lat, longitude: lng },
            },
          },
          systemInstruction:
            'Recommend real nearby places, transit stops, safety equipment shops, clinics, or hubs based on Google Maps data. Summarize key distances/utility concisely in Markdown.',
        },
      });
      const { webSources, mapSources } = extractGroundingMetadata(response);
      return {
        text: (response.text || '').trim(),
        modelUsed: model,
        mode: 'maps' as AIChatMode,
        webSources,
        mapSources,
      };
    };

    try {
      const res = await runMaps(WORKLINK_MODELS.PRIMARY_CHAT);
      setCachedGrounding(cacheKey, res);
      return res;
    } catch (err) {
      if (isTransientOrQuotaError(err)) {
        try {
          const res = await runMaps(WORKLINK_MODELS.FAST_CHAT);
          setCachedGrounding(cacheKey, res);
          return res;
        } catch (fallbackErr) {
          if (isTransientOrQuotaError(fallbackErr)) {
            const placesRes = await queryGooglePlacesFallback(query, lat, lng, areaLabel);
            if (placesRes) {
              setCachedGrounding(cacheKey, placesRes);
              return placesRes;
            }
          }
          throw fallbackErr;
        }
      }
      throw err;
    }
  }

  /**
   * Dedicated speech-to-text transcription using gemini-3.5-transcribe.
   */
  public async transcribeAudio(
    audioBase64: string,
    mimeType = 'audio/webm',
    languageHint = 'auto'
  ): Promise<{ text: string; modelUsed: string }> {
    const ai = getGeminiClient();
    const cleanBase64 = audioBase64.includes(',')
      ? audioBase64.slice(audioBase64.indexOf(',') + 1)
      : audioBase64;

    const hintNote =
      languageHint && languageHint !== 'auto'
        ? ` Expected spoken language code: ${languageHint}.`
        : ' Spoken audio may be in English, Hindi, Kannada, Marathi, Bengali, Tamil, Telugu, Gujarati, or Punjabi.';

    const response = await ai.models.generateContent({
      model: WORKLINK_MODELS.TRANSCRIBE,
      contents: [
        {
          inlineData: {
            mimeType: mimeType.split(';')[0] || 'audio/webm',
            data: cleanBase64,
          },
        },
        {
          text: `Transcribe this audio verbatim in its original spoken language/script.${hintNote} Output only the transcription text without extra commentary.`,
        },
      ],
    });

    return {
      text: (response.text || '').trim(),
      modelUsed: WORKLINK_MODELS.TRANSCRIBE,
    };
  }
}

export const geminiHubService = new GeminiHubService();
