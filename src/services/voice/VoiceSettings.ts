/**
 * @file VoiceSettings.ts
 * @description Voice assistant configuration, speech locales across all 10 WorkLink languages
 * (including Malayalam `ml-IN`), and persistence helpers for language, TTS, wake-word,
 * and hands-free listening preferences.
 */

import type { LanguageCode } from '../../context/LanguageContext';

export type VoiceLangMode = 'auto' | LanguageCode;

export const SPEECH_LOCALE_MAP: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  gu: 'gu-IN',
  pa: 'pa-IN',
  ml: 'ml-IN',
};

export const MIC_MODE_OPTIONS: Array<{ code: VoiceLangMode; short: string; label: string }> = [
  { code: 'auto', short: 'All 10', label: 'All Languages (Auto)' },
  { code: 'en', short: 'EN', label: 'English (0ms)' },
  { code: 'kn', short: 'ಕನ್ನಡ', label: 'Kannada (0ms)' },
  { code: 'hi', short: 'हिन्दी', label: 'Hindi (0ms)' },
  { code: 'mr', short: 'मराठी', label: 'Marathi (0ms)' },
  { code: 'bn', short: 'বাংলা', label: 'Bengali (0ms)' },
  { code: 'ta', short: 'தமிழ்', label: 'Tamil (0ms)' },
  { code: 'te', short: 'తెలుగు', label: 'Telugu (0ms)' },
  { code: 'gu', short: 'ગુજરાતી', label: 'Gujarati (0ms)' },
  { code: 'pa', short: 'ਪੰਜਾਬੀ', label: 'Punjabi (0ms)' },
  { code: 'ml', short: 'മലയാളം', label: 'Malayalam (0ms)' },
];

const LS_VOICE_LANG_KEY = 'worklink_voice_lang';
const LS_VOICE_TTS_KEY = 'worklink_voice_tts';
const LS_WAKE_WORD_KEY = 'worklink_voice_wake_word';
const LS_CONTINUOUS_KEY = 'worklink_voice_continuous';

export function loadSavedVoiceLang(fallback: VoiceLangMode): VoiceLangMode {
  try {
    const saved = localStorage.getItem(LS_VOICE_LANG_KEY) as VoiceLangMode | null;
    if (saved && MIC_MODE_OPTIONS.some((o) => o.code === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function saveVoiceLang(mode: VoiceLangMode): void {
  try {
    localStorage.setItem(LS_VOICE_LANG_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadTtsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(LS_VOICE_TTS_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveTtsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(LS_VOICE_TTS_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function loadWakeWordEnabled(): boolean {
  try {
    return localStorage.getItem(LS_WAKE_WORD_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveWakeWordEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(LS_WAKE_WORD_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function loadContinuousMode(): boolean {
  try {
    return localStorage.getItem(LS_CONTINUOUS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveContinuousMode(enabled: boolean): void {
  try {
    localStorage.setItem(LS_CONTINUOUS_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}
