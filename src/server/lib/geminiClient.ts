/**
 * @file geminiClient.ts
 * @description Server-side Google GenAI client factory and model constants.
 * Strictly keeps GEMINI_API_KEY on the Node.js server and configures the
 * required AI Studio User-Agent header.
 */

import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Standard non-paid Gemini model aliases used across WorkLink server endpoints.
 * (Respects the environment configuration where paid-tier-only models are not enabled.)
 */
export const WORKLINK_MODELS = {
  PRIMARY_CHAT: 'gemini-4-hydrogen',
  FAST_CHAT: 'gemini-3.1-flash-lite',
  TRANSCRIBE: 'gemini-3.5-transcribe',
  LIVE_VOICE: 'gemini-3.8-live',
} as const;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment');
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 60000,
      },
    });
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

/**
 * In development mode, queries `ai.models.list()` to verify which configured WorkLink
 * model IDs are exposed to the active API key and logs clear warnings for any missing IDs.
 */
export async function verifyAvailableModelsAtStartup(): Promise<void> {
  if (process.env.NODE_ENV === 'production' || !process.env.GEMINI_API_KEY) {
    return;
  }

  try {
    const ai = getGeminiClient();
    const pager = await ai.models.list();
    const availableIds = new Set<string>();
    for await (const model of pager) {
      if (model.name) {
        availableIds.add(model.name.replace(/^models\//, ''));
      }
      if (availableIds.size >= 100) break;
    }

    const configured = Object.entries(WORKLINK_MODELS);
    const missing = configured.filter(([, id]) => !availableIds.has(id));
    if (missing.length === 0) {
      console.info(
        `[Gemini] All configured models verified (${configured.map(([, id]) => id).join(', ')}).`
      );
    } else {
      console.warn(
        `[Gemini] Some configured WORKLINK_MODELS were not returned by models.list(): ${missing
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}. Available sample: ${Array.from(availableIds).slice(0, 8).join(', ')}`
      );
    }
  } catch (err) {
    console.warn(
      '[Gemini] Startup model verification skipped:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

