/**
 * @file VoiceCommandController.ts
 * @description Express HTTP controller handling universal AI assistant text/voice commands
 * with conversation history & app context, plus Google Gemini batch dictionary translation.
 */

import type { Request, Response } from 'express';
import {
  voiceAIService,
  type AssistantContextSnapshot,
  type ConversationTurnInput,
} from '../services/VoiceAIService.ts';
import { matchInstantCommand, matchSmartFallback } from '../../services/VoiceCommands.ts';

interface VoiceCommandRequestBody {
  transcript?: string;
  currentLanguage?: string;
  portalMode?: string;
  appContext?: AssistantContextSnapshot;
  conversationHistory?: ConversationTurnInput[];
}

interface VoiceAudioRequestBody {
  audioBase64?: string;
  mimeType?: string;
  currentLanguage?: string;
  portalMode?: string;
  appContext?: AssistantContextSnapshot;
  conversationHistory?: ConversationTurnInput[];
}

interface TranslateBatchRequestBody {
  entries?: Record<string, string>;
  targetLanguage?: string;
}

function sanitizeHistory(raw?: ConversationTurnInput[]): ConversationTurnInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .slice(-6)
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 500),
    }));
}

export class VoiceCommandController {
  /** Handles POST /api/voice-command */
  public async handleVoiceCommand(req: Request, res: Response): Promise<Response | void> {
    const {
      transcript,
      currentLanguage = 'en',
      portalMode = 'worker',
      appContext,
      conversationHistory,
    } = (req.body ?? {}) as VoiceCommandRequestBody;

    if (!transcript || !transcript.trim()) {
      return res.status(400).json({ error: 'No transcript provided' });
    }

    const cleanTranscript = transcript.trim();
    const instant = matchInstantCommand(cleanTranscript);
    if (instant) {
      return res.json(instant);
    }

    try {
      const result = await voiceAIService.processTranscript(
        cleanTranscript,
        currentLanguage,
        portalMode,
        appContext,
        sanitizeHistory(conversationHistory)
      );
      if (result.action && result.action !== 'unknown') {
        return res.json(result);
      }
      const fallback = matchSmartFallback(cleanTranscript);
      return res.json(fallback || result);
    } catch (error: unknown) {
      const fallback = matchSmartFallback(cleanTranscript);
      if (fallback) {
        return res.json(fallback);
      }
      const rawDetails = error instanceof Error ? error.message : 'Unknown error';
      console.error('Voice processing error:', rawDetails);
      return res.status(500).json({
        error: 'Failed to process voice command',
        details:
          process.env.NODE_ENV === 'production'
            ? 'Voice service temporarily unavailable.'
            : rawDetails,
      });
    }
  }

  /**
   * Handles POST /api/voice-audio: transcribes audio spoken in ANY of the 10 languages
   * and maps arbitrary spoken sentences to structured WorkLink actions or chat replies.
   */
  public async handleVoiceAudio(req: Request, res: Response): Promise<Response | void> {
    const {
      audioBase64,
      mimeType = 'audio/webm',
      currentLanguage = 'en',
      portalMode = 'worker',
      appContext,
      conversationHistory,
    } = (req.body ?? {}) as VoiceAudioRequestBody;

    if (!audioBase64) {
      return res.status(400).json({ error: 'audioBase64 is required' });
    }

    try {
      const aiResult = await voiceAIService.interpretAudio(
        audioBase64,
        mimeType,
        currentLanguage,
        portalMode,
        appContext,
        sanitizeHistory(conversationHistory)
      );

      const transcript = aiResult.transcript || '';
      if (!transcript && aiResult.action === 'unknown') {
        return res.json({
          transcript: '',
          action: 'chat_reply',
          params: {},
          message:
            'I did not hear any words clearly — try speaking closer to the mic or type your message.',
        });
      }

      if (aiResult.action && aiResult.action !== 'unknown') {
        return res.json(aiResult);
      }

      const instant = transcript ? matchInstantCommand(transcript) : null;
      if (instant) {
        return res.json({ transcript, ...instant });
      }

      const fallback = transcript ? matchSmartFallback(transcript) : null;
      if (fallback) {
        return res.json({ transcript, ...fallback });
      }

      return res.json({
        transcript,
        action: 'chat_reply',
        params: {},
        message: transcript ? `Heard: "${transcript}"` : 'Could not detect speech.',
      });
    } catch (error: unknown) {
      const rawDetails = error instanceof Error ? error.message : 'Unknown error';
      console.error('Voice audio error:', rawDetails);
      return res.status(500).json({
        error: 'Failed to process audio command',
        details:
          process.env.NODE_ENV === 'production'
            ? 'Voice audio service temporarily unavailable.'
            : rawDetails,
      });
    }
  }

  /** Handles POST /api/translate-batch for instant full-app localization across all 10 languages. */
  public async handleTranslateBatch(req: Request, res: Response): Promise<Response | void> {
    const { entries, targetLanguage } = (req.body ?? {}) as TranslateBatchRequestBody;

    if (!entries || typeof entries !== 'object' || !targetLanguage) {
      return res.status(400).json({ error: 'entries and targetLanguage are required' });
    }

    try {
      const translations = await voiceAIService.translateDictionaryBatch(entries, targetLanguage);
      return res.json({ translations });
    } catch (error: unknown) {
      const rawDetails = error instanceof Error ? error.message : 'Unknown error';
      console.error('Batch translation error:', rawDetails);
      return res.status(500).json({
        error: 'Failed to translate dictionary',
        details:
          process.env.NODE_ENV === 'production'
            ? 'Translation service temporarily unavailable.'
            : rawDetails,
      });
    }
  }
}

export const voiceCommandController = new VoiceCommandController();
