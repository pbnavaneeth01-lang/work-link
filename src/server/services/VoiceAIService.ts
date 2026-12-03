/**
 * @file VoiceAIService.ts
 * @description Server-side Google Gemini AI service (`gemini-4-hydrogen` with `gemini-3.1-flash-lite` fallback).
 * Understands arbitrary casual, Hinglish, Kanglish, regional, compound multi-step sentences,
 * multi-turn conversational follow-ups, voice form-filling extractions, and open-ended questions
 * across all 10 WorkLink languages.
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getGeminiClient, WORKLINK_MODELS } from '../lib/geminiClient.ts';
import type {
  AppVoiceAction,
  VoiceActionStep,
  VoiceCommandParams,
} from '../../services/VoiceCommands.ts';

const PRIMARY_MODEL = WORKLINK_MODELS.PRIMARY_CHAT; // 'gemini-4-hydrogen'
const FALLBACK_MODEL = WORKLINK_MODELS.FAST_CHAT; // 'gemini-3.1-flash-lite'
const TRANSIENT_ERROR_RE =
  /503|504|429|UNAVAILABLE|DEADLINE_EXCEEDED|RESOURCE_EXHAUSTED|timeout|timed out|high demand/i;

const dictTranslationCache = new Map<string, Record<string, string>>();

export type VoiceActionType = AppVoiceAction;

export interface ConversationTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantContextSnapshot {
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

/** Structured JSON payload returned to the client VoiceAssistant. */
export interface VoiceCommandResult {
  action: VoiceActionType;
  params: VoiceCommandParams;
  actions?: VoiceActionStep[];
  message: string;
}

const UNIVERSAL_PARAMS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    query: { type: Type.STRING },
    category: { type: Type.STRING },
    city: { type: Type.STRING },
    value: { type: Type.NUMBER },
    minWage: { type: Type.NUMBER },
    minRating: { type: Type.NUMBER },
    sort: { type: Type.STRING },
    code: { type: Type.STRING },
    view: { type: Type.STRING },
    mode: { type: Type.STRING },
    theme: { type: Type.STRING },
    status: { type: Type.STRING },
    index: { type: Type.NUMBER },
    form: { type: Type.STRING },
    field: { type: Type.STRING },
    valueText: { type: Type.STRING },
    valueNum: { type: Type.NUMBER },
    rating: { type: Type.NUMBER },
    fields: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        category: { type: Type.STRING },
        city: { type: Type.STRING },
        address: { type: Type.STRING },
        neighborhood: { type: Type.STRING },
        description: { type: Type.STRING },
        payRateInr: { type: Type.NUMBER },
        payType: { type: Type.STRING },
        spotsTotal: { type: Type.NUMBER },
        startTime: { type: Type.STRING },
        duration: { type: Type.STRING },
        name: { type: Type.STRING },
        phone: { type: Type.STRING },
        email: { type: Type.STRING },
        locationCity: { type: Type.STRING },
        upiId: { type: Type.STRING },
        bio: { type: Type.STRING },
        rating: { type: Type.NUMBER },
        comment: { type: Type.STRING },
      },
    },
  },
};

const ACTION_GUIDE = `You are the personal AI voice operator for WorkLink (India nearby daily-wage & shift jobs platform with Worker/Employer portals, Google Maps, GPS, Proof-Based Reviews, Offline PWA Shift Pinning, 3D Worksite Explorer, and AI Hub).

Available actions & params:
Worker & Marketplace:
- "search" { query: string } — search jobs by skill, role, keyword, or neighborhood.
- "set_category" { category: "All"|"Construction"|"Warehouse"|"Hospitality"|"Cleaning"|"Retail"|"Domestic"|"Delivery"|"Events"|"Security" }
- "set_city" { city: "Mumbai"|"Bengaluru"|"Delhi NCR"|"Hyderabad"|"Chennai"|"Pune"|"Kolkata" }
- "set_radius" { value: 1|5|10|25 }
- "set_min_wage" { minWage: number }
- "set_min_rating" { minRating: 0|3.5|4|4.5 }
- "set_sort" { sort: "wage_desc"|"wage_asc"|"distance"|"newest" }
- "set_view_mode" { view: "list"|"map" }
- "detect_location" {} — detect live GPS location.
- "clear_filters" {} — reset search/category/wage/rating filters.
- "read_job" { index?: number, query?: string } — read a specific job aloud (0-based index, e.g. first job = 0, second = 1).
- "compare_jobs" { query?: string } — compare visible top jobs aloud.
- "apply" { query?: string, index?: number } — trigger application confirmation workflow for matching or Nth job.
- "read_applications" {} — open shifts & speak statuses of user's applications.
- "open_shifts" {} — open My Shifts, Earnings & Completed shifts drawer.
- "open_saved_shifts" {} — open Offline Saved Shifts tab.
- "cancel_application" { query?: string } — cancel pending/approved application.
- "check_in" {} — start shift check-in on approved shift.
- "pin_shift_offline" { query?: string, index?: number } — save shift for offline viewing.
- "sync_offline" {} — sync queued offline actions.

Employer:
- "post_job" { fields?: { title?, category?, city?, address?, description?, payRateInr?, spotsTotal?, startTime?, duration? } } — open Post Job modal & start guided voice form filling with any pre-filled slots.
- "edit_job" { query?: string } — open editor for employer's matching/latest job.
- "toggle_job_status" { status: "open"|"cancelled", query?: string }
- "delete_job" { query?: string }
- "open_applicants" {} — open Applicant Manager modal.
- "search_applicants" { query?: string } — filter Applicant Manager by worker name or job title.
- "approve_applicant" { query?: string }
- "reject_applicant" { query?: string }
- "complete_shift" { query?: string }
- "view_performance" {} — open Employer Performance analytics and summarize KPIs.

Forms, Profile & Auth:
- "start_form" { form: "post_job"|"edit_profile"|"proof_review", field?: string, fields?: object }
- "set_form_field" { form?: "post_job"|"edit_profile"|"proof_review", field: string, valueText?: string, valueNum?: number }
- "prev_form_field" {}
- "clear_form_field" { field?: string }
- "repeat_question" {}
- "submit_form" {}
- "select_proof_photo" {} — open file picker inside ProofReviewModal.
- "open_profile" {}
- "open_verification" {}
- "check_verification_status" {}
- "open_auth" {}

System & Modals:
- "open_notifications" {} | "mark_notifications_read" {}
- "open_reviews" {}
- "open_3d_explorer" {}
- "open_ai_hub" {}
- "open_admin" {} (admin only)
- "close_modals" {}
- "set_language" { code: "en"|"kn"|"hi"|"mr"|"bn"|"ta"|"te"|"gu"|"pa"|"ml" }
- "toggle_theme" { theme?: "dark"|"light" }
- "switch_portal" { mode: "worker"|"employer" }
- "pause_listening" {} | "resume_listening" {} | "stop_listening" {} | "repeat_last" {}
- "confirm_action" {} | "cancel_action" {}
- "help_next" {} — advise user on what to do next based on pending tasks/shifts/verification.
- "logout" {}
- "chat_reply" {} — answer questions or casual conversation warmly and concisely.

CRITICAL RULES:
1. Understand ANY random, natural, emotional, Hinglish, Kanglish, Tanglish, or code-switched sentence across all 10 Indian languages (en, kn, hi, mr, bn, ta, te, gu, pa, ml).
   Example: "Hey WorkLink, Bengaluru alli construction jobs show maadu" -> actions: [set_city Bengaluru, set_category Construction].
2. USE CONVERSATION HISTORY & APP CONTEXT: If user just filtered Construction jobs and now says "Only Bengaluru" or "above 900 rupees" or "apply for the first one", apply ONLY the refinement / ordinal action without wiping previous filters!
3. If an activeForm is open (see App Context), prefer "set_form_field", "prev_form_field", "clear_form_field", "repeat_question", or "submit_form" when user is answering or editing form fields.
4. For multi-step requests, populate "actions" with ALL steps in order and mirror actions[0] at top level.
5. Never invent fake DB confirmations; write natural 1-2 sentence "message" in UI language (\${LANG}).`;

function buildPromptContextSummary(appContext?: AssistantContextSnapshot): string {
  if (!appContext) return '';
  const parts = [
    `City=${appContext.selectedCity || 'Mumbai'}`,
    `Category=${appContext.selectedCategory || 'All'}`,
    `Search="${appContext.searchQuery || ''}"`,
    `MinWage=${appContext.minWageFilter ?? 0}`,
    `View=${appContext.viewMode || 'list'}`,
    `VisibleJobs=${appContext.activeJobsCount ?? 'unknown'}`,
    `PendingApps=${appContext.pendingAppsCount ?? 0}`,
    `OwnedJobs=${appContext.ownedJobsCount ?? 0}`,
    `UnreadNotifs=${appContext.unreadNotificationsCount ?? 0}`,
    `OfflineQueue=${appContext.pendingSyncCount ?? 0}`,
    `Verified=${Boolean(appContext.aadhaarVerified)} (${appContext.verificationStatus || 'unverified'})`,
    `IsAdmin=${Boolean(appContext.isAdmin)}`,
  ];
  if (appContext.openModal) parts.push(`OpenModal=${appContext.openModal}`);
  if (appContext.activeForm) {
    parts.push(`ActiveForm=${JSON.stringify(appContext.activeForm)}`);
  }
  if (appContext.visibleJobs && appContext.visibleJobs.length > 0) {
    parts.push(`TopVisibleJobs=${JSON.stringify(appContext.visibleJobs.slice(0, 5))}`);
  }
  if (appContext.applicationsSummary && appContext.applicationsSummary.length > 0) {
    parts.push(`Apps=${JSON.stringify(appContext.applicationsSummary.slice(0, 6))}`);
  }
  return parts.join(' | ');
}

function formatConversationHistory(history?: ConversationTurnInput[]): string {
  if (!history || history.length === 0) return '';
  const recent = history.slice(-6);
  return (
    'Recent conversation:\n' +
    recent
      .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
      .join('\n')
  );
}

export class VoiceAIService {
  /**
   * Calls Gemini with `gemini-4-hydrogen` (`ThinkingLevel.LOW` for lowest latency)
   * and falls back to `gemini-3.1-flash-lite` cleanly with backoff on transient/504 errors.
   */
  private async generateWithFallback(
    params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
  ) {
    const ai = getGeminiClient();
    const baseConfig = (params.config ?? {}) as Record<string, unknown>;

    const invokeModel = (model: string) => {
      const configWithThinking =
        model === WORKLINK_MODELS.PRIMARY_CHAT
          ? {
              ...baseConfig,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            }
          : baseConfig;
      return ai.models.generateContent({
        model,
        contents: params.contents,
        config: configWithThinking,
      });
    };

    try {
      return await invokeModel(PRIMARY_MODEL);
    } catch (primaryErr) {
      const errMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const isTransient = TRANSIENT_ERROR_RE.test(errMsg);
      if (isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      console.info(
        `[VoiceAIService] Switching to fallback "${FALLBACK_MODEL}" after ${PRIMARY_MODEL} error: ${errMsg}`
      );
      try {
        return await invokeModel(FALLBACK_MODEL);
      } catch (fallbackErr) {
        const fallbackMsg =
          fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        console.info(
          `[VoiceAIService] Retrying primary "${PRIMARY_MODEL}" once after fallback error: ${fallbackMsg}`
        );
        return await invokeModel(PRIMARY_MODEL);
      }
    }
  }

  /**
   * Interprets ANY random text sentence (single command, multi-step compound request, Hinglish,
   * Kanglish, conversational follow-up, or form-filling answer) in any of the 10 WorkLink languages.
   */
  public async processTranscript(
    transcript: string,
    currentLanguage: string,
    portalMode: string,
    appContext?: AssistantContextSnapshot,
    conversationHistory?: ConversationTurnInput[]
  ): Promise<VoiceCommandResult> {
    const contextSummary = buildPromptContextSummary(appContext);
    const historyBlock = formatConversationHistory(conversationHistory);
    const guide = ACTION_GUIDE.replace('${LANG}', currentLanguage);

    const prompt = `${guide}

UI Language: ${currentLanguage} | Active Portal: ${portalMode}
App Context: ${contextSummary || 'Default'}
${historyBlock ? `${historyBlock}\n` : ''}
User Input: "${transcript}"

Return valid JSON matching the schema with "action", "params", optional "actions" array, and a natural "message" written in ${currentLanguage} (use native script when ${currentLanguage} is kn/hi/mr/bn/ta/te/gu/pa/ml).`;

    const response = await this.generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: { type: Type.STRING },
            params: UNIVERSAL_PARAMS_SCHEMA,
            actions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  action: { type: Type.STRING },
                  params: UNIVERSAL_PARAMS_SCHEMA,
                },
                required: ['action', 'params'],
              },
            },
            message: { type: Type.STRING },
          },
          required: ['action', 'params', 'message'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Partial<VoiceCommandResult>;
    return {
      action: (parsed.action as VoiceActionType) || 'chat_reply',
      params: parsed.params || {},
      ...(Array.isArray(parsed.actions) && parsed.actions.length > 0
        ? { actions: parsed.actions }
        : {}),
      message: parsed.message || 'Done!',
    };
  }

  /**
   * Uses Google Gemini to batch-translate the UI dictionary into any target Indian language
   * using chunked parallel calls and server-side caching.
   */
  public async translateDictionaryBatch(
    entries: Record<string, string>,
    targetLanguage: string
  ): Promise<Record<string, string>> {
    const keys = Object.keys(entries);
    if (keys.length === 0) return {};

    const cacheKey = `${targetLanguage}:${keys.length}`;
    const cached = dictTranslationCache.get(cacheKey);
    if (cached) return cached;

    const languageNames: Record<string, string> = {
      en: 'English',
      kn: 'Kannada (ಕನ್ನಡ)',
      hi: 'Hindi (हिन्दी)',
      mr: 'Marathi (मराठी)',
      bn: 'Bengali (বাংলা)',
      ta: 'Tamil (தமிழ்)',
      te: 'Telugu (తెలుగు)',
      gu: 'Gujarati (ગુજરાતી)',
      pa: 'Punjabi (ਪੰਜਾਬੀ)',
      ml: 'Malayalam (മലയാളം)',
    };

    const targetName = languageNames[targetLanguage] || targetLanguage;
    const chunkSize = 40;
    const chunks: Array<Record<string, string>> = [];

    for (let i = 0; i < keys.length; i += chunkSize) {
      const slice: Record<string, string> = {};
      for (const k of keys.slice(i, i + chunkSize)) {
        slice[k] = entries[k];
      }
      chunks.push(slice);
    }

    const translatedChunks = await Promise.all(
      chunks.map(async (chunkEntries) => {
        const prompt = `Translate all values in the following JSON dictionary from English into natural, idiomatic ${targetName} for the WorkLink India daily-wage jobs & employer portal.
Keep brand names ("WorkLink", "Google", "GPay", "PhonePe", "Paytm", "UPI", "Aadhaar", "eKYC") clear and accurate. Return ONLY valid JSON mapping the exact same keys to their translated strings:
${JSON.stringify(chunkEntries)}`;

        const response = await this.generateWithFallback({
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        try {
          return JSON.parse(response.text || '{}') as Record<string, string>;
        } catch {
          return chunkEntries;
        }
      })
    );

    const merged: Record<string, string> = {};
    for (const part of translatedChunks) {
      Object.assign(merged, part);
    }

    if (Object.keys(merged).length >= Math.floor(keys.length * 0.8)) {
      dictTranslationCache.set(cacheKey, merged);
    }
    return merged;
  }

  /**
   * Transcribes raw microphone audio in ANY of the 10 supported Indian languages (auto-detected)
   * and maps even casual random sentences to WorkLink app actions or conversational replies.
   */
  public async interpretAudio(
    audioBase64: string,
    mimeType = 'audio/webm',
    currentLanguage = 'en',
    portalMode = 'worker',
    appContext?: AssistantContextSnapshot,
    conversationHistory?: ConversationTurnInput[]
  ): Promise<VoiceCommandResult & { transcript: string }> {
    const audioPart = {
      inlineData: {
        mimeType,
        data: audioBase64,
      },
    };

    const contextSummary = buildPromptContextSummary(appContext);
    const historyBlock = formatConversationHistory(conversationHistory);
    const guide = ACTION_GUIDE.replace('${LANG}', currentLanguage);
    const prompt = `Listen to this WorkLink user's voice audio. They may speak ANY of the 10 languages (en, kn, hi, mr, bn, ta, te, gu, pa, ml) or Hinglish/Kanglish/mixed speech.
${guide}

UI Language: ${currentLanguage} | Active Portal: ${portalMode}
App Context: ${contextSummary || 'Default'}
${historyBlock ? `${historyBlock}\n` : ''}
Step 1: Transcribe the exact spoken words into "transcript".
Step 2: Map to action + params (plus optional "actions" array if multiple tasks requested), OR "chat_reply" with a helpful response.
Return JSON with "transcript", "action", "params", optional "actions", and "message" written in ${currentLanguage}.`;

    const response = await this.generateWithFallback({
      contents: {
        parts: [audioPart, { text: prompt }],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            action: { type: Type.STRING },
            params: UNIVERSAL_PARAMS_SCHEMA,
            actions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  action: { type: Type.STRING },
                  params: UNIVERSAL_PARAMS_SCHEMA,
                },
                required: ['action', 'params'],
              },
            },
            message: { type: Type.STRING },
          },
          required: ['transcript', 'action', 'params', 'message'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Partial<
      VoiceCommandResult & { transcript: string }
    >;

    return {
      transcript: (parsed.transcript || '').trim(),
      action: (parsed.action as VoiceActionType) || 'chat_reply',
      params: parsed.params || {},
      ...(Array.isArray(parsed.actions) && parsed.actions.length > 0
        ? { actions: parsed.actions }
        : {}),
      message: parsed.message || 'Done!',
    };
  }
}

export const voiceAIService = new VoiceAIService();
