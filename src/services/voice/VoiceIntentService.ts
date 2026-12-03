/**
 * @file VoiceIntentService.ts
 * @description Intent resolution client combining 0ms local regex matching,
 * conversational context memory, authenticated Gemini `/api/voice-command` and
 * `/api/voice-audio`, and smart conversational NLP fallback.
 */

import type { LanguageCode } from '../../context/LanguageContext';
import type { PortalMode } from '../../types';
import {
  matchInstantCommand,
  matchSmartFallback,
  type VoiceCommandPayload,
} from '../VoiceCommands';
import { getAuthIdToken } from '../../lib/firebase';

export interface AssistantConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantAppContext {
  selectedCity?: string;
  selectedCategory?: string;
  searchQuery?: string;
  minWageFilter?: number;
  minRatingFilter?: number;
  sortBy?: string;
  viewMode?: 'list' | 'map';
  activeJobsCount?: number;
  pendingAppsCount?: number;
  ownedJobsCount?: number;
  unreadNotificationsCount?: number;
  pendingSyncCount?: number;
  isAdmin?: boolean;
  verificationStatus?: string;
  aadhaarVerified?: boolean;
  openModal?: string | null;
  activeForm?: {
    formType: string;
    currentField?: string;
    awaitingSubmitConfirm?: boolean;
    draft?: Record<string, unknown>;
  } | null;
  visibleJobs?: Array<{
    index: number;
    id: string;
    title: string;
    category: string;
    city: string;
    payRateInr: number;
    payType: string;
  }>;
  applicationsSummary?: Array<{
    jobTitle: string;
    workerName: string;
    status: string;
  }>;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio recording'));
    reader.readAsDataURL(blob);
  });
}

export function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'audio/webm';
}

export async function interpretTextCommand(params: {
  transcript: string;
  language: LanguageCode;
  portalMode: PortalMode;
  appContext?: AssistantAppContext;
  conversationHistory?: AssistantConversationTurn[];
  signal: AbortSignal;
}): Promise<VoiceCommandPayload> {
  const cleanText = params.transcript.trim();
  const instant = matchInstantCommand(cleanText);
  if (instant) return instant;

  const idToken = await getAuthIdToken();
  if (!idToken) {
    const localFallback = matchSmartFallback(cleanText);
    if (localFallback) return localFallback;
    return {
      action: 'chat_reply',
      params: {},
      message:
        'Tell me any WorkLink action — like filtering jobs, filling a job post form, opening 3D view, or switching portals.',
    };
  }

  const response = await fetch('/api/voice-command', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    signal: params.signal,
    body: JSON.stringify({
      transcript: cleanText,
      currentLanguage: params.language,
      portalMode: params.portalMode,
      appContext: params.appContext,
      conversationHistory: (params.conversationHistory || []).slice(-6),
    }),
  });

  if (!response.ok) {
    const localFallback = matchSmartFallback(cleanText);
    if (localFallback) return localFallback;
    const errorData = (await response.json().catch(() => ({}))) as {
      error?: string;
      details?: string;
    };
    throw new Error(
      errorData.details
        ? `${errorData.error}: ${errorData.details}`
        : errorData.error || 'Voice interpretation failed'
    );
  }

  const data = (await response.json()) as VoiceCommandPayload;
  if (data.action === 'unknown') {
    const fallback = matchSmartFallback(cleanText);
    if (fallback) return fallback;
  }
  return data;
}

export async function interpretAudioCommand(params: {
  blob: Blob;
  rawMimeType: string;
  currentLanguage: LanguageCode;
  portalMode: PortalMode;
  appContext?: AssistantAppContext;
  conversationHistory?: AssistantConversationTurn[];
  cachedTranscript?: string;
  signal: AbortSignal;
}): Promise<VoiceCommandPayload & { transcript?: string }> {
  const idToken = await getAuthIdToken();
  const cachedText = (params.cachedTranscript || '').trim();

  if (!idToken) {
    if (cachedText) {
      const quickFallback = matchInstantCommand(cachedText) || matchSmartFallback(cachedText);
      if (quickFallback) return { ...quickFallback, transcript: cachedText };
    }
    throw new Error('NO_AUTH');
  }

  const audioBase64 = await blobToBase64(params.blob);
  const cleanMime = params.rawMimeType.split(';')[0] || 'audio/webm';

  const response = await fetch('/api/voice-audio', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    signal: params.signal,
    body: JSON.stringify({
      audioBase64,
      mimeType: cleanMime,
      currentLanguage: params.currentLanguage,
      portalMode: params.portalMode,
      appContext: params.appContext,
      conversationHistory: (params.conversationHistory || []).slice(-6),
    }),
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as {
      error?: string;
      details?: string;
    };
    throw new Error(errorData.details || errorData.error || 'Multilingual audio processing failed');
  }

  const data = (await response.json()) as VoiceCommandPayload & { transcript?: string };
  const resolvedTranscript = data.transcript || cachedText;
  if (data.action === 'unknown' && resolvedTranscript) {
    const localFallback =
      matchInstantCommand(resolvedTranscript) || matchSmartFallback(resolvedTranscript);
    if (localFallback) {
      return { ...localFallback, transcript: resolvedTranscript };
    }
  }
  return data;
}
