/**
 * @file VoiceResponseService.ts
 * @description Safe browser Text-to-Speech (SpeechSynthesis) feedback helper
 * honoring muted preferences, selecting active regional voice locale,
 * tracking previous spoken output for Repeat commands, and firing lifecycle hooks
 * to prevent microphone echo loops during continuous hands-free listening.
 */

import type { LanguageCode } from '../../context/LanguageContext';
import { SPEECH_LOCALE_MAP } from './VoiceSettings';

let lastSpokenMessage = '';
let lastSpokenLanguage: LanguageCode = 'en';

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getLastSpokenResponse(): { text: string; language: LanguageCode } {
  return { text: lastSpokenMessage, language: lastSpokenLanguage };
}

export function stopVoiceFeedback(): void {
  if (!isSpeechSynthesisAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis cancellation errors
  }
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
}

export function speakVoiceFeedback(
  text: string,
  language: LanguageCode,
  enabled: boolean,
  callbacks?: SpeakCallbacks
): void {
  const trimmed = text.trim();
  if (!trimmed) {
    callbacks?.onEnd?.();
    return;
  }

  lastSpokenMessage = trimmed;
  lastSpokenLanguage = language;

  if (!enabled || !isSpeechSynthesisAvailable()) {
    callbacks?.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(trimmed);
    utterance.lang = SPEECH_LOCALE_MAP[language] || 'en-IN';
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      callbacks?.onEnd?.();
    };

    utterance.onstart = () => {
      callbacks?.onStart?.();
    };
    utterance.onend = finishOnce;
    utterance.onerror = finishOnce;

    callbacks?.onStart?.();
    window.speechSynthesis.speak(utterance);

    // Fallback safety timer if browser speechSynthesis never fires onend
    const estimatedMs = Math.min(14000, Math.max(1800, trimmed.length * 70));
    window.setTimeout(finishOnce, estimatedMs);
  } catch {
    callbacks?.onEnd?.();
  }
}
