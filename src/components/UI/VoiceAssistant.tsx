/**
 * @file VoiceAssistant.tsx
 * @description Application-wide conversational AI voice operator for WorkLink.
 * Supports:
 *  - Hands-free "Hey WorkLink" wake-word standby & continuous listening
 *  - Anti-echo TTS/SpeechRecognition pause/resume + duplicate & noise suppression
 *  - Tab visibility suspension handling (honest microphone & OS limitations)
 *  - Interactive keyboard-free voice form filling (Post/Edit Job, Edit Profile, Proof Review)
 *  - Inline field corrections, previous-field navigation, clear field, and readback confirmation
 *  - Multi-turn conversation memory + full live app context sent to Gemini backend
 *  - All 10 supported Indian & English languages + regional Hinglish/Kanglish phrases
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Mic,
  MicOff,
  RefreshCw,
  X,
  AlertCircle,
  Globe,
  Square,
  Volume2,
  VolumeX,
  ShieldAlert,
  Check,
  MessageSquare,
  Send,
  Sparkles,
  Pause,
  Play,
  RotateCcw,
  Radio,
  FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalVoiceAgent } from '../../context/VoiceAgentContext';
import {
  extractWakeWordCommand,
  matchCategoryInText,
  matchCityInText,
  matchFormControlCommand,
  matchInstantCommand,
  matchSmartFallback,
  matchSpokenConfirmation,
  type AppVoiceAction,
  type VoiceCommandParams,
  type VoiceCommandPayload,
  type VoiceFormType,
} from '../../services/VoiceCommands';
import {
  MIC_MODE_OPTIONS,
  SPEECH_LOCALE_MAP,
  loadContinuousMode,
  loadSavedVoiceLang,
  loadTtsEnabled,
  loadWakeWordEnabled,
  saveContinuousMode,
  saveTtsEnabled,
  saveVoiceLang,
  saveWakeWordEnabled,
  type VoiceLangMode,
} from '../../services/voice/VoiceSettings';
import { evaluateVoicePermission } from '../../services/voice/VoicePermissionGuard';
import {
  getLastSpokenResponse,
  speakVoiceFeedback,
  stopVoiceFeedback,
} from '../../services/voice/VoiceResponseService';
import {
  getSupportedAudioMimeType,
  interpretAudioCommand,
  interpretTextCommand,
  type AssistantAppContext,
  type AssistantConversationTurn,
} from '../../services/voice/VoiceIntentService';
import {
  buildFormReadback,
  getCurrentStep,
  getFormStepPrompt,
  getFormSteps,
  parseFieldAnswer,
  type VoiceFormSessionState,
} from '../../services/voice/VoiceFormSession';
import { computeDistanceKm, getDefaultCityCoords } from '../../lib/geoUtils';
import type { JobListing } from '../../types';

interface VoiceAssistantProps {
  onOpenEditProfile: () => void;
  onOpenShifts: () => void;
  onOpenPostJob: () => void;
  onOpenApplicants?: () => void;
  onOpenNotifications?: () => void;
  onOpenAdmin?: () => void;
  onOpenReviews?: () => void;
  onOpen3DExplorer?: () => void;
  onOpenAIHub?: () => void;
  onOpenAuth?: () => void;
  onCloseAllModals?: () => void;
  onEditLatestJob?: () => void;
  onDeleteLatestJob?: () => Promise<void> | void;
  onToggleLatestJobStatus?: (status?: 'open' | 'cancelled') => Promise<void> | void;
}

interface PendingConfirmation {
  command: VoiceCommandPayload;
  prompt: string;
}

type MicStatus =
  | 'idle'
  | 'standby'
  | 'listening'
  | 'paused'
  | 'processing'
  | 'executing'
  | 'speaking'
  | 'error';

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitAudioContext?: typeof AudioContext;
  }
}

const MAX_CONSECUTIVE_MIC_ERRORS = 4;
const DUPLICATE_SUPPRESS_WINDOW_MS = 2200;

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  onOpenEditProfile,
  onOpenShifts,
  onOpenPostJob,
  onOpenApplicants,
  onOpenNotifications,
  onOpenAdmin,
  onOpenReviews,
  onOpen3DExplorer,
  onOpenAIHub,
  onOpenAuth,
  onCloseAllModals,
  onEditLatestJob,
  onDeleteLatestJob,
  onToggleLatestJobStatus,
}) => {
  const {
    currentUser,
    isAdmin,
    selectedCategory,
    setSelectedCategory,
    selectedCity,
    setSelectedCity,
    selectedRadius,
    setSelectedRadius,
    minWageFilter,
    setMinWageFilter,
    minRatingFilter,
    setMinRatingFilter,
    sortBy,
    setSortBy,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    userCoords,
    setPortalMode,
    portalMode,
    darkMode,
    toggleDarkMode,
    showToast,
    jobs,
    applications,
    unreadNotificationCount,
    pendingSyncCount,
    applyToJob,
    cancelApplication,
    startShiftCheckIn,
    approveWorkerApplication,
    rejectWorkerApplication,
    completeWorkerShift,
    markAllNotificationsRead,
    togglePinShiftOffline,
    syncOfflineQueueNow,
    triggerDetectLocation,
    clearFilters,
    logoutUser,
  } = useWorkLink();
  const { setLanguage, currentLanguage, t } = useLanguage();
  const voiceAgent = useOptionalVoiceAgent();

  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasMediaRecorder =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const [voiceLangMode, setVoiceLangMode] = useState<VoiceLangMode>(() => {
    if (!hasMediaRecorder && hasSpeechRecognition) return currentLanguage;
    return loadSavedVoiceLang('auto');
  });
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(() => loadTtsEnabled());
  const [wakeWordEnabled, setWakeWordEnabled] = useState<boolean>(() => loadWakeWordEnabled());
  const [continuousMode, setContinuousMode] = useState<boolean>(() => loadContinuousMode());
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [conversationHistory, setConversationHistory] = useState<AssistantConversationTurn[]>([]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isRecognitionActive = useRef(false);
  const interimTimerRef = useRef<number | null>(null);
  const hasExecutedUtteranceRef = useRef(false);
  const latestSpeechTextRef = useRef('');
  const abortControllerRef = useRef<AbortController | null>(null);
  const autoClearTimerRef = useRef<number | null>(null);

  // Reliability & anti-echo refs
  const isSpeakingRef = useRef(false);
  const pausedForTtsRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const wakeReadyUntilRef = useRef<number>(0);
  const lastExecutedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const consecutiveMicErrorsRef = useRef(0);
  const prefilledFormKeysRef = useRef<Set<string>>(new Set());
  const lastReferencedJobIdRef = useRef<string | null>(null);

  // Audio recording + Voice Activity Detection in 'auto' mode
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const maxRecordTimerRef = useRef<number | null>(null);
  const isAutoRecordingRef = useRef(false);
  const cancelledRecordingRef = useRef(false);

  // Mutable state mirrors for callbacks/timers
  const voiceLangModeRef = useRef(voiceLangMode);
  voiceLangModeRef.current = voiceLangMode;
  const wakeWordEnabledRef = useRef(wakeWordEnabled);
  wakeWordEnabledRef.current = wakeWordEnabled;
  const continuousModeRef = useRef(continuousMode);
  continuousModeRef.current = continuousMode;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const pendingConfirmRef = useRef(pendingConfirm);
  pendingConfirmRef.current = pendingConfirm;
  const voiceAgentRef = useRef(voiceAgent);
  voiceAgentRef.current = voiceAgent;
  const conversationHistoryRef = useRef(conversationHistory);
  conversationHistoryRef.current = conversationHistory;

  const ownedJobs = useMemo(
    () => (currentUser?.uid ? jobs.filter((j) => j.employerId === currentUser.uid) : []),
    [jobs, currentUser?.uid]
  );
  const ownsEditableJobs = ownedJobs.length > 0;

  // Filtered & sorted jobs matching WorkerDashboard so ordinals ("first job") stay exact
  const visibleJobs = useMemo(() => {
    const getDailyWage = (job: JobListing) =>
      job.payType === 'hourly' ? job.payRateInr * 8 : job.payRateInr;
    const tokens = (searchQuery ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const origin = userCoords
      ? { lat: userCoords.lat, lng: userCoords.lng }
      : getDefaultCityCoords(selectedCity);

    const matched = jobs
      .filter((job) => {
        const matchesCat = selectedCategory === 'All' || job.category === selectedCategory;
        const blob = [job.title, job.description, job.neighborhood, job.city, job.category]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const matchesSearch = tokens.length === 0 || tokens.every((tk) => blob.includes(tk));
        const matchesWage = minWageFilter === 0 || getDailyWage(job) >= minWageFilter;
        const matchesRating = minRatingFilter === 0 || (job.employer?.rating ?? 0) >= minRatingFilter;
        return matchesCat && matchesSearch && matchesWage && matchesRating;
      })
      .map((job) => {
        const hasCoords =
          typeof job.coordinates?.lat === 'number' &&
          Number.isFinite(job.coordinates.lat) &&
          typeof job.coordinates?.lng === 'number' &&
          Number.isFinite(job.coordinates.lng);
        const distanceKm = hasCoords
          ? computeDistanceKm(origin, {
              lat: job.coordinates!.lat as number,
              lng: job.coordinates!.lng as number,
            })
          : null;
        return { job, distanceKm };
      });

    matched.sort((a, b) => {
      if (sortBy === 'wage_desc') return getDailyWage(b.job) - getDailyWage(a.job);
      if (sortBy === 'wage_asc') return getDailyWage(a.job) - getDailyWage(b.job);
      if (sortBy === 'distance') {
        return (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY);
      }
      if (sortBy === 'newest') {
        return new Date(b.job.createdAt || 0).getTime() - new Date(a.job.createdAt || 0).getTime();
      }
      return 0;
    });

    const inRadius = matched.filter((e) => e.distanceKm !== null && e.distanceKm <= selectedRadius);
    const ungeocoded = matched.filter((e) => e.distanceKm === null);
    return [...inRadius, ...ungeocoded].map((e) => e.job);
  }, [
    jobs,
    selectedCategory,
    searchQuery,
    minWageFilter,
    minRatingFilter,
    userCoords,
    selectedCity,
    sortBy,
    selectedRadius,
  ]);

  const micStatus: MicStatus = useMemo(() => {
    if (error && !isListening && !isProcessing) return 'error';
    if (isExecuting) return 'executing';
    if (isProcessing) return 'processing';
    if (isSpeaking) return 'speaking';
    if (isPaused) return 'paused';
    if (isListening && wakeWordEnabled && Date.now() > wakeReadyUntilRef.current && !voiceAgent?.formSession) {
      return 'standby';
    }
    if (isListening) return 'listening';
    return 'idle';
  }, [error, isListening, isProcessing, isExecuting, isSpeaking, isPaused, wakeWordEnabled, voiceAgent?.formSession]);

  const appendTurn = useCallback((role: 'user' | 'assistant', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setConversationHistory((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && last.text === clean) return prev;
      return [...prev.slice(-9), { role, text: clean }];
    });
  }, []);

  const scheduleAutoClear = useCallback(
    (delayMs = 9000) => {
      if (autoClearTimerRef.current !== null) {
        window.clearTimeout(autoClearTimerRef.current);
      }
      if (!isPromptOpen && !voiceAgentRef.current?.formSession && !pendingConfirmRef.current) {
        autoClearTimerRef.current = window.setTimeout(() => {
          setAssistantMessage('');
        }, delayMs);
      }
    },
    [isPromptOpen]
  );

  /** Cleans up Web Audio analyser, media stream tracks, and timers after audio capture. */
  const cleanupAudioResources = useCallback(() => {
    if (vadRafRef.current !== null) {
      window.cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (maxRecordTimerRef.current !== null) {
      window.clearTimeout(maxRecordTimerRef.current);
      maxRecordTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    isAutoRecordingRef.current = false;
  }, []);

  /** Stops whichever capture pipeline (MediaRecorder / SpeechRecognition) is active. */
  const stopAllCapture = useCallback(
    (cancelResult = false) => {
      if (interimTimerRef.current !== null) {
        window.clearTimeout(interimTimerRef.current);
        interimTimerRef.current = null;
      }
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
      if (recognitionRef.current && isRecognitionActive.current) {
        try {
          if (cancelResult) recognitionRef.current.abort();
          else recognitionRef.current.stop();
        } catch {
          // Ignore stop errors
        }
        isRecognitionActive.current = false;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelledRecordingRef.current = cancelResult;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          cleanupAudioResources();
        }
      } else {
        cleanupAudioResources();
      }
      setIsListening(false);
    },
    [cleanupAudioResources]
  );

  const startPassiveRecognition = useCallback(() => {
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (isPausedRef.current || isSpeakingRef.current) return false;
    if (!recognitionRef.current || isRecognitionActive.current) return false;
    try {
      hasExecutedUtteranceRef.current = false;
      latestSpeechTextRef.current = '';
      recognitionRef.current.start();
      return true;
    } catch {
      return false;
    }
  }, []);

  /** Speaks assistant text aloud while temporarily pausing active mic capture to avoid self-echo. */
  const speakResponse = useCallback(
    (text: string, lang = currentLanguage) => {
      const clean = text.trim();
      if (!clean) return;
      setAssistantMessage(clean);
      appendTurn('assistant', clean);

      speakVoiceFeedback(clean, lang, ttsEnabled, {
        onStart: () => {
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          if (isRecognitionActive.current) {
            pausedForTtsRef.current = true;
            stopAllCapture(true);
          }
        },
        onEnd: () => {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          const wantsResume =
            pausedForTtsRef.current ||
            (shouldKeepListeningRef.current &&
              (wakeWordEnabledRef.current ||
                continuousModeRef.current ||
                Boolean(voiceAgentRef.current?.formSession) ||
                Boolean(pendingConfirmRef.current)));
          pausedForTtsRef.current = false;

          if (wantsResume && !isPausedRef.current && !(typeof document !== 'undefined' && document.hidden)) {
            if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = window.setTimeout(() => {
              startPassiveRecognition();
            }, 220);
          }
        },
      });
    },
    [appendTurn, currentLanguage, startPassiveRecognition, stopAllCapture, ttsEnabled]
  );

  const handleToggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
    saveTtsEnabled(next);
    if (!next) {
      stopVoiceFeedback();
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    } else {
      speakResponse('Voice feedback enabled.', currentLanguage);
    }
  };

  const handleToggleWakeWord = () => {
    if (!hasSpeechRecognition) {
      setError(
        'Hands-free "Hey WorkLink" wake-word standby requires a browser supporting Web Speech Recognition. Tap the mic or type below instead.'
      );
      setIsPromptOpen(true);
      return;
    }
    const next = !wakeWordEnabled;
    setWakeWordEnabled(next);
    saveWakeWordEnabled(next);
    setError(null);
    if (next) {
      setIsPaused(false);
      shouldKeepListeningRef.current = true;
      startPassiveRecognition();
      setAssistantMessage(
        'Wake-word standby active. Say "Hey WorkLink" followed by any command while this tab stays open.'
      );
    } else if (!continuousMode) {
      shouldKeepListeningRef.current = false;
      stopAllCapture(true);
      setAssistantMessage('Wake-word standby disabled.');
    }
  };

  const handleTogglePauseResume = () => {
    if (isPaused) {
      setIsPaused(false);
      isPausedRef.current = false;
      shouldKeepListeningRef.current = true;
      setError(null);
      startPassiveRecognition();
      speakResponse('Resumed listening.');
    } else {
      setIsPaused(true);
      isPausedRef.current = true;
      shouldKeepListeningRef.current = false;
      stopAllCapture(true);
      stopVoiceFeedback();
      setAssistantMessage('Listening paused. Tap Resume or say Resume listening.');
    }
  };

  const handleRepeatLast = () => {
    const prev = getLastSpokenResponse();
    if (!prev.text) {
      const msg = assistantMessage || 'There is no previous response to repeat yet.';
      speakResponse(msg);
      return;
    }
    speakResponse(prev.text, prev.language);
  };

  const handleSelectMicMode = (mode: VoiceLangMode) => {
    setVoiceLangMode(mode);
    setShowModeMenu(false);
    setError(null);
    saveVoiceLang(mode);
    if (isListening) {
      stopAllCapture(true);
    }
  };

  // Enforce honest browser tab suspension limits: stop mic immediately when hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      if (
        document.hidden &&
        (isListening ||
          isRecognitionActive.current ||
          isAutoRecordingRef.current ||
          shouldKeepListeningRef.current)
      ) {
        shouldKeepListeningRef.current = false;
        isPausedRef.current = true;
        if (resumeTimerRef.current !== null) {
          window.clearTimeout(resumeTimerRef.current);
          resumeTimerRef.current = null;
        }
        stopAllCapture(true);
        setIsPaused(true);
        const msg =
          'Listening paused because the browser tab went into the background. Tap Resume or Mic when ready.';
        setAssistantMessage(msg);
        appendTurn('assistant', msg);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [appendTurn, isListening, stopAllCapture]);

  const findMatchingJob = useCallback(
    (query?: string, ordinalIndex?: number) => {
      if (typeof ordinalIndex === 'number' && ordinalIndex >= 0 && ordinalIndex < visibleJobs.length) {
        if (!query) return visibleJobs[ordinalIndex];
        const needle = query.toLowerCase();
        const catFiltered = visibleJobs.filter(
          (j) =>
            (j.title ?? '').toLowerCase().includes(needle) ||
            (j.category ?? '').toLowerCase().includes(needle) ||
            (j.city ?? '').toLowerCase().includes(needle) ||
            (j.neighborhood ?? '').toLowerCase().includes(needle)
        );
        if (catFiltered[ordinalIndex]) return catFiltered[ordinalIndex];
      }
      if (!query) {
        if (lastReferencedJobIdRef.current) {
          const prevJob = jobs.find((j) => j.id === lastReferencedJobIdRef.current);
          if (prevJob) return prevJob;
        }
        return visibleJobs[0] ?? jobs[0];
      }
      const needle = query.toLowerCase();
      return (
        visibleJobs.find(
          (j) =>
            (j.title ?? '').toLowerCase().includes(needle) ||
            (j.category ?? '').toLowerCase().includes(needle) ||
            (j.employer?.companyName ?? '').toLowerCase().includes(needle) ||
            (j.neighborhood ?? '').toLowerCase().includes(needle) ||
            (j.city ?? '').toLowerCase().includes(needle)
        ) ||
        jobs.find(
          (j) =>
            (j.title ?? '').toLowerCase().includes(needle) ||
            (j.category ?? '').toLowerCase().includes(needle) ||
            (j.employer?.companyName ?? '').toLowerCase().includes(needle) ||
            (j.neighborhood ?? '').toLowerCase().includes(needle) ||
            (j.city ?? '').toLowerCase().includes(needle)
        )
      );
    },
    [jobs, visibleJobs]
  );

  const openModalForFormType = useCallback(
    (formType: VoiceFormType): string | null => {
      if (formType === 'post_job') {
        if (portalMode !== 'employer') setPortalMode('employer');
        onOpenPostJob();
        return null;
      }
      if (formType === 'edit_profile') {
        onOpenEditProfile();
        return null;
      }
      // proof_review
      const completedUnreviewed = applications.find((a) => a.status === 'shift_completed');
      if (!completedUnreviewed) {
        onOpenShifts();
        return 'Proof reviews are unlocked after a shift is marked completed. Opened My Shifts to view your shift status.';
      }
      onOpenShifts();
      return null;
    },
    [applications, onOpenEditProfile, onOpenPostJob, onOpenShifts, portalMode, setPortalMode]
  );

  const executeFormSubmitWithValidation = useCallback(
    async (formType: VoiceFormType): Promise<string> => {
      const bridge = voiceAgentRef.current?.getFormBridge(formType);
      if (!bridge) {
        return 'The form is no longer open. Please reopen it to submit.';
      }
      const snap = bridge.getSnapshot();
      if (formType === 'proof_review') {
        const imgCount = Number(snap.proofImagesCount ?? 0);
        if (imgCount < 1) {
          const steps = getFormSteps('proof_review');
          const imgStepIdx = steps.findIndex((s) => s.key === 'proofImages');
          voiceAgentRef.current?.advanceFormStep(Math.max(0, imgStepIdx));
          voiceAgentRef.current?.setAwaitingSubmitConfirm(false);
          return 'A review cannot be submitted without at least 1 real uploaded proof photo. Say open photo picker or select an image in the upload box.';
        }
      }
      const ok = await bridge.submitForm();
      if (ok) {
        voiceAgentRef.current?.endFormSession();
        prefilledFormKeysRef.current.clear();
        if (formType === 'post_job') return 'Job shift published successfully!';
        if (formType === 'edit_profile') return 'Profile details saved successfully!';
        return 'Proof-backed review submitted for verification!';
      }
      return 'Could not submit the form yet. Please check any highlighted validation message on the form.';
    },
    []
  );

  const handleFormStepVoiceInput = useCallback(
    async (rawText: string, session: VoiceFormSessionState): Promise<string | null> => {
      const agent = voiceAgentRef.current;
      if (!agent) return null;

      // 1. Form control commands always take precedence inside an active form
      const formCmd = matchFormControlCommand(rawText);
      if (formCmd) {
        if (formCmd.action === 'prev_form_field') {
          const prevSession = agent.prevFormStep();
          if (!prevSession) return null;
          const prevStep = getCurrentStep(prevSession);
          const snap = agent.getFormBridge(prevSession.formType)?.getSnapshot();
          return `Moved back to ${prevStep?.label || 'previous field'}. ${getFormStepPrompt(prevSession, {
            proofImagesCount: Number(snap?.proofImagesCount ?? 0),
          })}`;
        }

        if (formCmd.action === 'repeat_question') {
          const snap = agent.getFormBridge(session.formType)?.getSnapshot();
          return getFormStepPrompt(session, {
            proofImagesCount: Number(snap?.proofImagesCount ?? 0),
          });
        }

        if (formCmd.action === 'clear_form_field') {
          const cleared = agent.clearCurrentFormField();
          if (!cleared) return null;
          const step = getCurrentStep(cleared);
          return `Cleared ${step?.label || 'this field'}. ${step?.question || ''}`;
        }

        if (formCmd.action === 'select_proof_photo') {
          const bridge = agent.getFormBridge('proof_review') || agent.getFormBridge(session.formType);
          if (bridge?.openProofPicker) {
            bridge.openProofPicker();
            return 'Opened the photo selector. Please choose 1 to 5 real proof photos from your device.';
          }
          return 'Please click the proof photo upload area on the review form to pick your image.';
        }

        if (formCmd.action === 'submit_form') {
          const bridge = agent.getFormBridge(session.formType);
          const snap = bridge?.getSnapshot() || session.draft;
          const imgCount = Number(snap.proofImagesCount ?? 0);
          if (session.formType === 'proof_review' && imgCount < 1) {
            const steps = getFormSteps('proof_review');
            const imgIdx = steps.findIndex((s) => s.key === 'proofImages');
            agent.advanceFormStep(Math.max(0, imgIdx));
            return 'You must upload at least 1 real proof photo before submitting a review. Say open photo picker to attach one.';
          }
          const steps = getFormSteps(session.formType);
          agent.advanceFormStep(steps.length - 1);
          agent.setAwaitingSubmitConfirm(true);
          return buildFormReadback(session.formType, { ...session.draft, ...snap }, {
            proofImagesCount: imgCount,
          });
        }

        if (formCmd.action === 'set_form_field' && formCmd.params.field) {
          const targetField = formCmd.params.field;
          const steps = getFormSteps(session.formType);
          const matchingStep = steps.find((s) => s.key === targetField);
          let normalizedVal: unknown =
            formCmd.params.valueNum !== undefined ? formCmd.params.valueNum : formCmd.params.valueText;
          let extraPatch: Record<string, unknown> | undefined;

          if (matchingStep && typeof normalizedVal === 'string') {
            const parsed = parseFieldAnswer(matchingStep, normalizedVal, session.formType);
            if (!parsed.ok) return parsed.error;
            normalizedVal = parsed.value;
            extraPatch = parsed.secondaryPatch;
          }

          if (targetField === 'city' || targetField === 'locationCity') {
            const matchedCity = matchCityInText(String(normalizedVal || ''));
            if (matchedCity) normalizedVal = matchedCity;
            if (session.formType === 'post_job' && !extraPatch) {
              extraPatch = { neighborhood: normalizedVal };
            }
          }
          if (targetField === 'category') {
            const matchedCat = matchCategoryInText(String(normalizedVal || ''));
            if (matchedCat) normalizedVal = matchedCat;
          }

          const updated = agent.patchFormSessionFields({
            [targetField]: normalizedVal,
            ...(extraPatch || {}),
          });
          const label = matchingStep?.label || targetField;
          const snap = updated ? agent.getFormBridge(updated.formType)?.getSnapshot() : undefined;
          const prompt = updated
            ? getFormStepPrompt(updated, { proofImagesCount: Number(snap?.proofImagesCount ?? 0) })
            : '';
          return `Updated ${label} to ${Array.isArray(normalizedVal) ? normalizedVal.join(', ') : String(normalizedVal)}. ${prompt}`;
        }
      }

      // 2. Final confirmation step inside form session
      if (session.awaitingSubmitConfirm) {
        const confirmDecision = matchSpokenConfirmation(rawText);
        if (confirmDecision === 'confirm') {
          return executeFormSubmitWithValidation(session.formType);
        }
        if (confirmDecision === 'cancel') {
          agent.setAwaitingSubmitConfirm(false);
          return 'Paused submission. Tell me any field you want to change, say previous field, or say submit form when ready.';
        }
      }

      // 3. Otherwise treat utterance as answer to the current active step
      const currentStep = getCurrentStep(session);
      if (!currentStep || currentStep.type === 'confirm') {
        return buildFormReadback(session.formType, session.draft);
      }

      if (currentStep.type === 'proof_images') {
        const bridge = agent.getFormBridge('proof_review');
        const snap = bridge?.getSnapshot();
        const count = Number(snap?.proofImagesCount ?? 0);
        if (/\b(open|pick|choose|select|upload|browse|photo|image)\b/i.test(rawText)) {
          bridge?.openProofPicker?.();
          return 'Opening proof image selector. Choose 1 to 5 real proof images, then say submit review.';
        }
        if (count < 1) {
          return 'At least 1 real uploaded proof photo is required. Say open photo picker or select an image from your device.';
        }
        const nextSession = agent.advanceFormStep();
        if (!nextSession) return null;
        return getFormStepPrompt(nextSession, { proofImagesCount: count });
      }

      const parsed = parseFieldAnswer(currentStep, rawText, session.formType);
      if (!parsed.ok) {
        return parsed.error;
      }

      agent.patchFormSessionFields({
        [currentStep.key]: parsed.value,
        ...(parsed.secondaryPatch || {}),
      });
      prefilledFormKeysRef.current.add(currentStep.key);

      // Compute next step cleanly (auto-skip category if already explicitly pre-supplied when creating a job)
      const steps = getFormSteps(session.formType);
      let nextIdx = session.stepIndex + 1;
      while (
        nextIdx < steps.length - 1 &&
        steps[nextIdx].key === 'category' &&
        prefilledFormKeysRef.current.has('category')
      ) {
        nextIdx++;
      }

      const nextSession = agent.advanceFormStep(nextIdx);
      if (!nextSession) return null;
      const snap = agent.getFormBridge(nextSession.formType)?.getSnapshot();
      return getFormStepPrompt(nextSession, {
        proofImagesCount: Number(snap?.proofImagesCount ?? 0),
      });
    },
    [executeFormSubmitWithValidation]
  );

  /** Executes a single WorkLink command step against live context & UI state, returning optional dynamic voice output. */
  const executeStep = async (
    action: AppVoiceAction,
    params: VoiceCommandParams,
    summaryMessage: string,
    suppressIndividualToasts = false
  ): Promise<string | void> => {
    switch (action) {
      case 'search':
        if (params.query !== undefined) {
          setPortalMode('worker');
          setSearchQuery(params.query);
          if (params.query && !suppressIndividualToasts) {
            showToast(`Searching for: ${params.query}`, 'info');
          }
        }
        break;

      case 'set_category':
        if (params.category) {
          setPortalMode('worker');
          setSelectedCategory(params.category);
          if (!suppressIndividualToasts) showToast(`Category: ${params.category}`, 'info');
        }
        break;

      case 'set_city':
        if (params.city) {
          setPortalMode('worker');
          setSelectedCity(params.city);
          if (!suppressIndividualToasts) showToast(`Location center: ${params.city}`, 'info');
        }
        break;

      case 'set_radius':
        if (params.value) {
          setPortalMode('worker');
          setSelectedRadius(params.value);
          if (!suppressIndividualToasts) showToast(`Radius set to ${params.value} km`, 'info');
        }
        break;

      case 'set_min_wage':
        if (typeof params.minWage === 'number') {
          setPortalMode('worker');
          setMinWageFilter(params.minWage);
          if (!suppressIndividualToasts) {
            showToast(
              params.minWage === 0 ? 'Cleared minimum wage filter' : `Minimum wage: ₹${params.minWage}/day`,
              'info'
            );
          }
        }
        break;

      case 'set_min_rating':
        if (typeof params.minRating === 'number') {
          setPortalMode('worker');
          setMinRatingFilter(params.minRating);
          if (!suppressIndividualToasts) {
            showToast(
              params.minRating === 0 ? 'Cleared rating filter' : `Minimum rating: ${params.minRating}★`,
              'info'
            );
          }
        }
        break;

      case 'set_sort':
        if (params.sort) {
          setPortalMode('worker');
          setSortBy(params.sort);
          if (!suppressIndividualToasts) {
            showToast(`Sorted by ${params.sort.replace('_', ' ')}`, 'info');
          }
        }
        break;

      case 'set_language':
        if (params.code) {
          setLanguage(params.code);
        }
        break;

      case 'set_view_mode':
        if (params.view) {
          setPortalMode('worker');
          setViewMode(params.view);
          if (!suppressIndividualToasts) {
            showToast(
              params.view === 'map' ? 'Opened Google Map View' : 'Opened Job List View',
              'info'
            );
          }
        }
        break;

      case 'open_profile':
        onOpenEditProfile();
        break;

      case 'open_shifts':
        voiceAgentRef.current?.setShiftsActiveTab('shifts');
        onOpenShifts();
        break;

      case 'open_saved_shifts':
        voiceAgentRef.current?.setShiftsActiveTab('cached');
        onOpenShifts();
        return 'Opened your Saved Offline Shifts vault.';

      case 'open_notifications':
        if (onOpenNotifications) onOpenNotifications();
        return unreadNotificationCount > 0
          ? `Opened Notifications. You have ${unreadNotificationCount} unread notification(s).`
          : 'Opened Notifications. You are all caught up.';

      case 'mark_notifications_read':
        await markAllNotificationsRead();
        if (!suppressIndividualToasts) showToast('Marked all notifications as read.', 'success');
        break;

      case 'open_admin':
        if (isAdmin && onOpenAdmin) onOpenAdmin();
        break;

      case 'open_reviews':
        if (onOpenReviews) onOpenReviews();
        else onOpenShifts();
        break;

      case 'open_3d_explorer':
        if (onOpen3DExplorer) onOpen3DExplorer();
        break;

      case 'open_ai_hub':
        if (onOpenAIHub) onOpenAIHub();
        break;

      case 'open_auth':
        if (onOpenAuth) onOpenAuth();
        else onOpenEditProfile();
        return 'Opened Account & Login Portal.';

      case 'open_verification': {
        onOpenEditProfile();
        window.setTimeout(() => {
          voiceAgentRef.current?.getFormBridge('edit_profile')?.openVerificationDialog?.();
        }, 120);
        return 'Opened Profile Verification dialog.';
      }

      case 'check_verification_status': {
        const status = currentUser?.verificationStatus || (currentUser?.aadhaarVerified ? 'verified' : 'unverified');
        if (status === 'verified' || currentUser?.aadhaarVerified) {
          return 'Your account is verified. Employers and workers can see your verified trust badge.';
        }
        if (status === 'pending_review') {
          return 'Your verification request is currently pending admin review.';
        }
        return 'Your account is not verified yet. Say open verification to submit a verification request.';
      }

      case 'close_modals':
        if (onCloseAllModals) onCloseAllModals();
        voiceAgentRef.current?.endFormSession();
        prefilledFormKeysRef.current.clear();
        setShowModeMenu(false);
        setPendingConfirm(null);
        break;

      case 'post_job': {
        if (portalMode !== 'employer') setPortalMode('employer');
        onOpenPostJob();
        const prefilled = (params.fields as Record<string, unknown>) || {};
        prefilledFormKeysRef.current = new Set(Object.keys(prefilled));
        const session = voiceAgentRef.current?.startFormSession('post_job', prefilled, 'title');
        if (session) {
          const catNote = prefilled.category ? `Category set to ${String(prefilled.category)}. ` : '';
          return `Opened job posting form. ${catNote}${getFormStepPrompt(session)}`;
        }
        break;
      }

      case 'start_form': {
        const targetForm: VoiceFormType = params.form || 'post_job';
        const warning = openModalForFormType(targetForm);
        if (warning) return warning;
        const prefilled = (params.fields as Record<string, unknown>) || {};
        prefilledFormKeysRef.current = new Set(Object.keys(prefilled));
        const session = voiceAgentRef.current?.startFormSession(
          targetForm,
          prefilled,
          params.field
        );
        if (session) {
          const snap = voiceAgentRef.current?.getFormBridge(targetForm)?.getSnapshot();
          return getFormStepPrompt(session, {
            proofImagesCount: Number(snap?.proofImagesCount ?? 0),
          });
        }
        break;
      }

      case 'set_form_field': {
        const activeSession = voiceAgentRef.current?.formSession;
        const targetForm: VoiceFormType = params.form || activeSession?.formType || 'edit_profile';
        if (!activeSession || activeSession.formType !== targetForm) {
          const warning = openModalForFormType(targetForm);
          if (warning) return warning;
          const initialVal =
            params.valueNum !== undefined ? params.valueNum : params.valueText;
          const patch =
            params.field && initialVal !== undefined ? { [params.field]: initialVal } : {};
          const started = voiceAgentRef.current?.startFormSession(targetForm, patch, params.field);
          if (started && params.field && initialVal !== undefined) {
            return `Opened ${targetForm.replace('_', ' ')} and updated ${params.field} to ${String(initialVal)}. Say confirm to save, or tell me another field to change.`;
          }
          break;
        }
        return (
          (await handleFormStepVoiceInput(
            `change ${params.field || ''} to ${String(params.valueNum ?? params.valueText ?? '')}`,
            activeSession
          )) || summaryMessage
        );
      }

      case 'prev_form_field':
      case 'clear_form_field':
      case 'repeat_question':
      case 'submit_form':
      case 'select_proof_photo': {
        const activeSession = voiceAgentRef.current?.formSession;
        if (!activeSession) {
          return 'There is no active voice form right now. Say create a new job, edit profile, or submit review to start.';
        }
        const controlText =
          action === 'prev_form_field'
            ? 'previous field'
            : action === 'clear_form_field'
              ? 'clear this field'
              : action === 'repeat_question'
                ? 'repeat the question'
                : action === 'select_proof_photo'
                  ? 'open photo picker'
                  : 'submit the form';
        return (await handleFormStepVoiceInput(controlText, activeSession)) || summaryMessage;
      }

      case 'edit_job':
        if (portalMode !== 'employer') setPortalMode('employer');
        if (onEditLatestJob) {
          onEditLatestJob();
          const ownedFirst = ownedJobs[0];
          const session = voiceAgentRef.current?.startFormSession(
            'post_job',
            ownedFirst ? { ...ownedFirst } : {},
            'title'
          );
          if (session) {
            return 'Opened your latest job shift in the editor. Tell me which field to change, for example "Change the salary to 900 rupees", or say submit form.';
          }
        }
        break;

      case 'toggle_job_status':
        if (portalMode !== 'employer') setPortalMode('employer');
        if (onToggleLatestJobStatus) await onToggleLatestJobStatus(params.status);
        break;

      case 'delete_job':
        if (onDeleteLatestJob) await onDeleteLatestJob();
        break;

      case 'open_applicants':
        if (portalMode !== 'employer') setPortalMode('employer');
        voiceAgentRef.current?.setApplicantSearchQuery('');
        if (onOpenApplicants) onOpenApplicants();
        break;

      case 'search_applicants': {
        if (portalMode !== 'employer') setPortalMode('employer');
        const q = (params.query || '').trim();
        voiceAgentRef.current?.setApplicantSearchQuery(q);
        if (onOpenApplicants) onOpenApplicants();
        const matching = applications.filter(
          (a) =>
            !q ||
            a.workerName.toLowerCase().includes(q.toLowerCase()) ||
            a.jobTitle.toLowerCase().includes(q.toLowerCase())
        );
        if (matching.length === 0) {
          return q
            ? `No applicants matched "${q}".`
            : 'There are currently no worker applications.';
        }
        const summary = matching
          .slice(0, 4)
          .map((a) => `${a.workerName} for ${a.jobTitle} (${a.status.replace('_', ' ')})`)
          .join('; ');
        return `Found ${matching.length} applicant(s): ${summary}.`;
      }

      case 'approve_applicant': {
        if (portalMode !== 'employer') setPortalMode('employer');
        const needle = params.query?.toLowerCase();
        const pendingApp = applications.find(
          (a) =>
            a.status === 'pending' &&
            (!needle ||
              a.workerName.toLowerCase().includes(needle) ||
              a.jobTitle.toLowerCase().includes(needle))
        );
        if (pendingApp) {
          await approveWorkerApplication(pendingApp.id);
          return `Approved ${pendingApp.workerName} for ${pendingApp.jobTitle}.`;
        }
        if (onOpenApplicants) onOpenApplicants();
        return 'Opened Applicant Manager — no matching pending application found.';
      }

      case 'reject_applicant': {
        if (portalMode !== 'employer') setPortalMode('employer');
        const needle = params.query?.toLowerCase();
        const rejectableApp = applications.find(
          (a) =>
            (a.status === 'pending' || a.status === 'approved') &&
            (!needle ||
              a.workerName.toLowerCase().includes(needle) ||
              a.jobTitle.toLowerCase().includes(needle))
        );
        if (rejectableApp) {
          const ok = await rejectWorkerApplication(rejectableApp.id);
          return ok
            ? `Declined application for ${rejectableApp.workerName}.`
            : `Could not reject ${rejectableApp.workerName}'s application.`;
        }
        if (onOpenApplicants) onOpenApplicants();
        return 'Opened Applicant Manager — no pending or approved application matched to decline.';
      }

      case 'complete_shift': {
        if (portalMode !== 'employer') setPortalMode('employer');
        const needle = params.query?.toLowerCase();
        const activeApp = applications.find(
          (a) =>
            (a.status === 'shift_started' || a.status === 'approved') &&
            (!needle ||
              a.workerName.toLowerCase().includes(needle) ||
              a.jobTitle.toLowerCase().includes(needle))
        );
        if (activeApp) {
          const ok = await completeWorkerShift(activeApp.id);
          return ok
            ? `Marked ${activeApp.workerName}'s shift as completed.`
            : 'Could not complete that shift right now.';
        }
        if (onOpenApplicants) onOpenApplicants();
        return 'Opened Applicant Manager to manage active shifts.';
      }

      case 'view_performance': {
        if (portalMode !== 'employer') setPortalMode('employer');
        if (onCloseAllModals) onCloseAllModals();
        voiceAgentRef.current?.triggerFocusPerformance();
        const openCount = ownedJobs.filter((j) => j.status !== 'cancelled').length;
        const filled = ownedJobs.reduce((acc, j) => acc + (j.spotsFilled || 0), 0);
        const total = ownedJobs.reduce((acc, j) => acc + (j.spotsTotal || 0), 0);
        return `Employer performance summary: You have ${ownedJobs.length} posted job(s) (${openCount} active), ${filled} of ${total} worker spots filled, and ${applications.length} total application(s).`;
      }

      case 'read_job': {
        setPortalMode('worker');
        const job = findMatchingJob(params.query, params.index ?? 0);
        if (!job) {
          return 'No matching jobs are visible with your current filters.';
        }
        lastReferencedJobIdRef.current = job.id;
        voiceAgentRef.current?.setSelectedJobId(job.id);
        const spotsLeft = Math.max(0, job.spotsTotal - job.spotsFilled);
        return `${job.title}, category ${job.category}, by ${job.employer.companyName} in ${job.neighborhood || job.city}, ${job.city}. Pays ₹${job.payRateInr} (${job.payType}) via ${job.payoutSchedule}. Starts ${job.startTime} for ${job.duration}, with ${spotsLeft} spots remaining. Description: ${job.description}`;
      }

      case 'compare_jobs': {
        setPortalMode('worker');
        const top = visibleJobs.slice(0, 3);
        if (top.length === 0) {
          return 'No jobs match your current filters to compare.';
        }
        if (top.length === 1) {
          return `Only one job matches right now: ${top[0].title} paying ₹${top[0].payRateInr} (${top[0].payType}) in ${top[0].city}.`;
        }
        const parts = top.map(
          (j, idx) =>
            `Option ${idx + 1}: ${j.title} in ${j.city}, ₹${j.payRateInr} (${j.payType}), employer rated ${j.employer.rating} stars`
        );
        return `Comparing top ${top.length} matching jobs: ${parts.join('. ')}.`;
      }

      case 'read_applications': {
        onOpenShifts();
        if (applications.length === 0) {
          return 'You have not applied to any shifts yet. Tell me a job type like Construction or Warehouse to search.';
        }
        const summary = applications
          .slice(0, 5)
          .map((a) => `${a.jobTitle} is ${a.status.replace('_', ' ')}`)
          .join('; ');
        return `Opened My Shifts. You have ${applications.length} application(s): ${summary}.`;
      }

      case 'apply': {
        if (portalMode !== 'worker') {
          setPortalMode('worker');
          return 'Switched to Worker Portal. Tell me which job you want to apply for.';
        }
        const targetJob = params.jobId
          ? jobs.find((j) => j.id === params.jobId)
          : findMatchingJob(params.query, params.index);
        if (targetJob) {
          lastReferencedJobIdRef.current = targetJob.id;
          await applyToJob(targetJob.id);
          return `Applied for "${targetJob.title}" in ${targetJob.city} paying ₹${targetJob.payRateInr} (${targetJob.payType}).`;
        }
        return params.query
          ? `Could not find a job matching "${params.query}".`
          : t('voiceApplyGuide') || 'Please select or name a job from the list to apply.';
      }

      case 'cancel_application': {
        const needle = params.query?.toLowerCase();
        const cancellable = applications.find(
          (a) =>
            (a.status === 'pending' || a.status === 'approved') &&
            (!needle || a.jobTitle.toLowerCase().includes(needle))
        );
        if (cancellable) {
          await cancelApplication(cancellable.id);
          return `Cancelled your application for ${cancellable.jobTitle}.`;
        }
        onOpenShifts();
        return 'No pending or approved application found to cancel.';
      }

      case 'check_in': {
        const approvedApp = applications.find((a) => a.status === 'approved');
        if (approvedApp) {
          await startShiftCheckIn(approvedApp.id);
          return `Checked in for ${approvedApp.jobTitle}!`;
        }
        onOpenShifts();
        return 'Opened My Shifts. Check-in becomes available once an employer approves your shift.';
      }

      case 'pin_shift_offline': {
        const target = params.jobId
          ? jobs.find((j) => j.id === params.jobId)
          : findMatchingJob(params.query, params.index);
        if (target) {
          togglePinShiftOffline(target.id);
          return `Updated offline bookmark for ${target.title}.`;
        }
        onOpenShifts();
        return 'Opened Saved Offline Shifts.';
      }

      case 'sync_offline':
        await syncOfflineQueueNow();
        return pendingSyncCount > 0
          ? `Triggered offline sync for ${pendingSyncCount} pending operation(s).`
          : 'Your offline queue is already up to date.';

      case 'pause_listening':
        setIsPaused(true);
        isPausedRef.current = true;
        shouldKeepListeningRef.current = false;
        stopAllCapture(true);
        return 'Listening paused. Tap Resume whenever you want me to listen again.';

      case 'resume_listening':
        setIsPaused(false);
        isPausedRef.current = false;
        shouldKeepListeningRef.current = true;
        startPassiveRecognition();
        return 'Resumed listening. Tell me what you want to do.';

      case 'stop_listening':
        setIsPaused(false);
        setWakeWordEnabled(false);
        saveWakeWordEnabled(false);
        setContinuousMode(false);
        saveContinuousMode(false);
        shouldKeepListeningRef.current = false;
        stopAllCapture(true);
        return 'Voice listening stopped.';

      case 'repeat_last': {
        const prev = getLastSpokenResponse();
        return prev.text || 'I have not spoken any previous message yet.';
      }

      case 'help_next': {
        const notes: string[] = [];
        if (currentUser?.verificationStatus !== 'verified' && !currentUser?.aadhaarVerified) {
          notes.push('Your profile verification is not completed yet');
        }
        if (portalMode === 'worker') {
          const approved = applications.find((a) => a.status === 'approved');
          const completed = applications.find((a) => a.status === 'shift_completed');
          const pending = applications.filter((a) => a.status === 'pending').length;
          if (approved) notes.push(`You have an approved shift (${approved.jobTitle}) ready for check-in`);
          if (completed) notes.push(`You completed ${completed.jobTitle} — upload at least 1 proof photo to submit a review`);
          if (pending > 0) notes.push(`You have ${pending} pending application(s) waiting for employer approval`);
          if (notes.length === 0) notes.push('You can search nearby jobs by category, pay, or city, or apply for an open shift');
        } else {
          const pending = applications.filter((a) => a.status === 'pending').length;
          const active = applications.filter((a) => a.status === 'shift_started').length;
          if (pending > 0) notes.push(`You have ${pending} pending worker application(s) to approve or decline`);
          if (active > 0) notes.push(`You have ${active} checked-in shift(s) ready to mark complete`);
          if (notes.length === 0) notes.push('Post a new shift or inspect hiring performance in your Employer Dashboard');
        }
        if (unreadNotificationCount > 0) {
          notes.push(`You also have ${unreadNotificationCount} unread notification(s)`);
        }
        if (pendingSyncCount > 0) {
          notes.push(`${pendingSyncCount} offline shift update(s) are queued to sync`);
        }
        return `${notes.join('. ')}. Tell me which task you want me to run!`;
      }

      case 'toggle_theme':
        if (params.theme === 'dark') {
          if (!darkMode) toggleDarkMode();
        } else if (params.theme === 'light') {
          if (darkMode) toggleDarkMode();
        } else {
          toggleDarkMode();
        }
        break;

      case 'switch_portal':
        if (params.mode) {
          setPortalMode(params.mode);
          if (!suppressIndividualToasts) showToast(summaryMessage, 'info');
        }
        break;

      case 'detect_location':
        triggerDetectLocation();
        break;

      case 'clear_filters':
        clearFilters();
        break;

      case 'logout':
        await logoutUser();
        break;

      case 'chat_reply':
        break;

      default:
        break;
    }
  };

  /** Executes a validated single or multi-step command payload immediately against app state. */
  const performCommand = async (data: VoiceCommandPayload) => {
    setError(null);
    setIsExecuting(true);
    try {
      const steps =
        data.actions && data.actions.length > 0
          ? data.actions
          : [{ action: data.action, params: data.params }];

      const isCompound = steps.length > 1;
      const dynamicOutputs: string[] = [];
      for (const step of steps) {
        const res = await executeStep(step.action, step.params || {}, data.message, isCompound);
        if (typeof res === 'string' && res.trim()) {
          dynamicOutputs.push(res.trim());
        }
      }

      const finalSpoken = dynamicOutputs.length > 0 ? dynamicOutputs.join(' ') : data.message;
      const feedbackLang = data.params.code || currentLanguage;
      if (finalSpoken) {
        speakResponse(finalSpoken, feedbackLang);
      }

      if (isCompound && finalSpoken) {
        showToast(finalSpoken, 'success');
      }
    } finally {
      setIsExecuting(false);
    }
  };

  /** Runs permission checks & interactive confirmation guards before calling `performCommand`. */
  const executeAction = async (data: VoiceCommandPayload) => {
    const decision = evaluateVoicePermission(data, {
      isAuthenticated: Boolean(currentUser),
      portalMode,
      isAdmin,
      ownsEditableJobs,
    });

    if (!decision.allowed) {
      const denial = decision.denialReason || 'Action not permitted.';
      setError(denial);
      setAssistantMessage('');
      speakResponse(denial, currentLanguage);
      showToast(denial, 'warning');
      return;
    }

    if (decision.requiresConfirmation && decision.confirmationPrompt) {
      // Enhance apply confirmation prompt with resolved job details when available
      let prompt = decision.confirmationPrompt;
      if (data.action === 'apply' && portalMode === 'worker') {
        const previewJob = data.params.jobId
          ? jobs.find((j) => j.id === data.params.jobId)
          : findMatchingJob(data.params.query, data.params.index);
        if (previewJob) {
          lastReferencedJobIdRef.current = previewJob.id;
          prompt = `Apply for "${previewJob.title}" in ${previewJob.city} paying ₹${previewJob.payRateInr} (${previewJob.payType})? Say confirm or tap Confirm.`;
        }
      }
      setPendingConfirm({ command: data, prompt });
      speakResponse(prompt, currentLanguage);
      return;
    }

    await performCommand(data);
  };

  const buildAppContext = (): AssistantAppContext => {
    const activeSession = voiceAgentRef.current?.formSession;
    const bridgeSnap = activeSession
      ? voiceAgentRef.current?.getFormBridge(activeSession.formType)?.getSnapshot()
      : undefined;
    const currentStep = activeSession ? getCurrentStep(activeSession) : null;

    return {
      selectedCity,
      selectedCategory: selectedCategory === 'All' ? undefined : selectedCategory,
      searchQuery: searchQuery || undefined,
      minWageFilter,
      minRatingFilter,
      sortBy,
      viewMode,
      activeJobsCount: visibleJobs.length,
      pendingAppsCount: applications.filter((a) => a.status === 'pending').length,
      ownedJobsCount: ownedJobs.length,
      unreadNotificationsCount: unreadNotificationCount,
      pendingSyncCount,
      isAdmin,
      verificationStatus: currentUser?.verificationStatus,
      aadhaarVerified: Boolean(currentUser?.aadhaarVerified),
      openModal: voiceAgentRef.current?.openModal ?? null,
      activeForm: activeSession
        ? {
            formType: activeSession.formType,
            currentField: currentStep?.key,
            awaitingSubmitConfirm: activeSession.awaitingSubmitConfirm,
            draft: { ...activeSession.draft, ...(bridgeSnap || {}) },
          }
        : null,
      visibleJobs: visibleJobs.slice(0, 5).map((j, idx) => ({
        index: idx,
        id: j.id,
        title: j.title,
        category: j.category,
        city: j.city,
        payRateInr: j.payRateInr,
        payType: j.payType,
      })),
      applicationsSummary: applications.slice(0, 8).map((a) => ({
        jobTitle: a.jobTitle,
        workerName: a.workerName,
        status: a.status,
      })),
    };
  };

  const handleProcessAudioBlob = async (blob: Blob, rawMimeType: string) => {
    if (hasExecutedUtteranceRef.current) return;

    const cachedText = latestSpeechTextRef.current.trim();
    if (blob.size < 400) {
      if (cachedText) {
        const quickFallback = matchSmartFallback(cachedText);
        if (quickFallback) {
          hasExecutedUtteranceRef.current = true;
          await executeAction(quickFallback);
          return;
        }
      }
      setError("I didn't hear anything. Please speak clearly or type your request below.");
      setAssistantMessage('');
      return;
    }

    abortControllerRef.current?.abort('superseded');
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const requestTimeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort('timeout');
    }, 18000);

    setIsProcessing(true);
    setAssistantMessage(t('processingMsg') || 'Thinking...');
    setError(null);

    try {
      const data = await interpretAudioCommand({
        blob,
        rawMimeType,
        currentLanguage,
        portalMode,
        appContext: buildAppContext(),
        conversationHistory: conversationHistoryRef.current,
        cachedTranscript: cachedText,
        signal: controller.signal,
      });

      if (data.transcript) {
        setTranscript(data.transcript);
        appendTurn('user', data.transcript);
      }

      hasExecutedUtteranceRef.current = true;
      await executeAction(data);
    } catch (err: unknown) {
      const isAbort =
        controller.signal.aborted || (err instanceof Error && err.name === 'AbortError');
      if (isAbort && !timedOut) {
        return;
      }

      if (cachedText) {
        const fallback = matchSmartFallback(cachedText);
        if (fallback) {
          hasExecutedUtteranceRef.current = true;
          await executeAction(fallback);
          return;
        }
      }

      if (err instanceof Error && err.message === 'NO_AUTH') {
        setError('Sign in with Google for cloud Voice audio AI, pick a 0ms language, or type below.');
        setAssistantMessage('');
        setIsPromptOpen(true);
        return;
      }

      if (timedOut) {
        setError('Voice AI timed out. Try typing below or pick a 0ms language.');
      } else {
        setError('Voice AI is temporarily busy. Try typing below or pick a 0ms language.');
      }
    } finally {
      window.clearTimeout(requestTimeout);
      if (abortControllerRef.current === controller) {
        setIsProcessing(false);
        scheduleAutoClear();
      }
    }
  };

  const handleProcessCommand = async (
    rawText: string,
    stopAfter = true,
    forceRun = false,
    source: 'voice' | 'text' = 'voice'
  ) => {
    let cleanText = rawText.trim();
    if (
      !cleanText ||
      /^[\p{P}\p{S}\s]+$/u.test(cleanText) ||
      (cleanText.length < 2 && !/^\d$/.test(cleanText))
    ) {
      return;
    }

    // Wake-word gating in passive standby mode
    const wakeInfo = extractWakeWordCommand(cleanText);
    const activeForm = voiceAgentRef.current?.formSession;
    const isWakeActiveWindow = Date.now() <= wakeReadyUntilRef.current;

    if (source === 'voice' && wakeWordEnabledRef.current && !activeForm && !pendingConfirmRef.current) {
      if (wakeInfo.hasWakeWord) {
        wakeReadyUntilRef.current = Date.now() + 18000;
        if (!wakeInfo.commandText) {
          hasExecutedUtteranceRef.current = true;
          stopAllCapture(true);
          speakResponse('Yes, I am listening. How can I help you in WorkLink?');
          return;
        }
        cleanText = wakeInfo.commandText;
      } else if (!isWakeActiveWindow) {
        // Passive standby ignores chatter without "Hey WorkLink"
        return;
      }
    } else if (wakeInfo.hasWakeWord && wakeInfo.commandText) {
      cleanText = wakeInfo.commandText;
    }

    // Duplicate command suppression against overlapping SpeechRecognition results
    const normalizedDupKey = cleanText.toLowerCase();
    const now = Date.now();
    if (
      source === 'voice' &&
      !forceRun &&
      lastExecutedRef.current.text === normalizedDupKey &&
      now - lastExecutedRef.current.at < DUPLICATE_SUPPRESS_WINDOW_MS
    ) {
      return;
    }

    lastExecutedRef.current = { text: normalizedDupKey, at: now };
    appendTurn('user', cleanText);

    // 1. Check active confirmation card ("Yes confirm" / "No cancel")
    if (pendingConfirmRef.current) {
      const confirmDecision = matchSpokenConfirmation(cleanText);
      if (confirmDecision === 'confirm') {
        const cmd = pendingConfirmRef.current.command;
        hasExecutedUtteranceRef.current = true;
        setPendingConfirm(null);
        if (stopAfter) stopAllCapture(true);
        await performCommand(cmd);
        scheduleAutoClear();
        return;
      }
      if (confirmDecision === 'cancel') {
        hasExecutedUtteranceRef.current = true;
        setPendingConfirm(null);
        if (stopAfter) stopAllCapture(true);
        speakResponse('Okay, cancelled that action.');
        scheduleAutoClear();
        return;
      }
    }

    // 2. Check active conversational Voice Form session BEFORE global instant matching
    if (activeForm) {
      // Allow emergency close/pause/stop/repeat even inside forms
      const maybeLifecycle = matchInstantCommand(cleanText);
      if (
        maybeLifecycle &&
        ['close_modals', 'pause_listening', 'resume_listening', 'stop_listening', 'repeat_last'].includes(
          maybeLifecycle.action
        )
      ) {
        hasExecutedUtteranceRef.current = true;
        if (stopAfter) stopAllCapture(true);
        await executeAction(maybeLifecycle);
        scheduleAutoClear();
        return;
      }

      hasExecutedUtteranceRef.current = true;
      if (stopAfter) stopAllCapture(true);
      const reply = await handleFormStepVoiceInput(cleanText, activeForm);
      if (reply) {
        speakResponse(reply);
      }
      scheduleAutoClear();
      return;
    }

    // 3. Instant 0ms local match (no network/Gemini latency for direct commands)
    const instantMatch = matchInstantCommand(cleanText);
    if (instantMatch) {
      hasExecutedUtteranceRef.current = true;
      if (stopAfter) stopAllCapture(true);
      await executeAction(instantMatch);
      scheduleAutoClear();
      return;
    }

    // Defer full audio processing when auto-recording in All-10 mode
    if (!forceRun && voiceLangMode === 'auto' && isAutoRecordingRef.current) {
      hasExecutedUtteranceRef.current = false;
      stopAllCapture(false);
      return;
    }

    // 4. Complex / contextual natural-language Gemini intent interpretation
    hasExecutedUtteranceRef.current = true;
    if (stopAfter) stopAllCapture(true);

    abortControllerRef.current?.abort('superseded');
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const requestTimeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort('timeout');
    }, 18000);

    setIsProcessing(true);
    setError(null);
    setAssistantMessage(t('processingMsg') || 'Thinking...');

    try {
      const data = await interpretTextCommand({
        transcript: cleanText,
        language: voiceLangMode === 'auto' ? currentLanguage : voiceLangMode,
        portalMode,
        appContext: buildAppContext(),
        conversationHistory: conversationHistoryRef.current,
        signal: controller.signal,
      });
      await executeAction(data);
    } catch (err: unknown) {
      const isAbort =
        controller.signal.aborted ||
        (err instanceof Error && err.name === 'AbortError');

      if (isAbort && !timedOut) {
        return;
      }

      const fallback = matchSmartFallback(cleanText);
      if (fallback) {
        await executeAction(fallback);
        return;
      }

      setError(
        timedOut
          ? 'Assistant timed out. Try a shorter command or filter.'
          : 'Assistant could not process that request right now.'
      );
    } finally {
      window.clearTimeout(requestTimeout);
      if (abortControllerRef.current === controller) {
        setIsProcessing(false);
        scheduleAutoClear();
      }
    }
  };

  const handleSubmitTypedPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const typed = textInput.trim();
    if (!typed || isProcessing) return;
    setTextInput('');
    setTranscript(typed);
    await handleProcessCommand(typed, true, true, 'text');
  };

  const processCommandRef = useRef(handleProcessCommand);
  processCommandRef.current = handleProcessCommand;

  const processAudioBlobRef = useRef(handleProcessAudioBlob);
  processAudioBlobRef.current = handleProcessAudioBlob;

  const setSearchQueryRef = useRef(setSearchQuery);
  setSearchQueryRef.current = setSearchQuery;

  const startPassiveRecognitionRef = useRef(startPassiveRecognition);
  startPassiveRecognitionRef.current = startPassiveRecognition;

  useEffect(() => {
    const SpeechRecognitionCtor =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) return;

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    const effectiveLang = voiceLangMode === 'auto' ? currentLanguage : voiceLangMode;
    recognition.lang = SPEECH_LOCALE_MAP[effectiveLang] || 'en-IN';

    recognition.onstart = () => {
      if (isSpeakingRef.current) {
        try {
          recognition.abort();
        } catch {
          // Ignore
        }
        return;
      }
      setIsListening(true);
      isRecognitionActive.current = true;
      hasExecutedUtteranceRef.current = false;
      latestSpeechTextRef.current = '';
      setError(null);
      consecutiveMicErrorsRef.current = 0;

      // Preserve pendingConfirm & active forms so spoken confirmation/answers work seamlessly!
      if (!pendingConfirmRef.current && !voiceAgentRef.current?.formSession) {
        setAssistantMessage(
          wakeWordEnabledRef.current && Date.now() > wakeReadyUntilRef.current
            ? t('micStatusStandby')
            : voiceLangMode === 'auto'
              ? t('listeningAllLangs')
              : t('listeningMsg') || 'Listening...'
        );
      }
    };

    recognition.onresult = (event) => {
      if (isPausedRef.current) return;

      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interimTranscript += piece;
        }
      }

      const activeText = (finalTranscript || interimTranscript).trim();
      if (!activeText) return;

      const wakeInfo = extractWakeWordCommand(activeText);
      const browserActuallySpeaking =
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        Boolean((window.speechSynthesis as SpeechSynthesis & { speaking?: boolean }).speaking);

      if (isSpeakingRef.current && browserActuallySpeaking && !wakeInfo.hasWakeWord) {
        return;
      }
      if (wakeInfo.hasWakeWord && isSpeakingRef.current) {
        stopVoiceFeedback();
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }

      consecutiveMicErrorsRef.current = 0;
      latestSpeechTextRef.current = activeText;
      setTranscript(activeText);

      if (interimTimerRef.current) {
        window.clearTimeout(interimTimerRef.current);
        interimTimerRef.current = null;
      }

      const immediate = matchInstantCommand(activeText);
      const isStarterFragment =
        /^(open|show|find|search|apply|go|turn|switch|change|set|can|could|please|hey|i|want|need|create|post)$/i.test(
          activeText
        );

      if (finalTranscript) {
        void processCommandRef.current(finalTranscript, true, false, 'voice');
      } else if (
        immediate &&
        immediate.action !== 'search' &&
        immediate.action !== 'apply' &&
        !voiceAgentRef.current?.formSession &&
        !isStarterFragment
      ) {
        void processCommandRef.current(activeText, true, false, 'voice');
      } else if (!isStarterFragment && !voiceAgentRef.current?.formSession) {
        interimTimerRef.current = window.setTimeout(() => {
          void processCommandRef.current(activeText, true, false, 'voice');
        }, 900);
      }
    };

    recognition.onerror = (event) => {
      isRecognitionActive.current = false;
      if (event.error === 'aborted') {
        if (!isAutoRecordingRef.current) setIsListening(false);
        return;
      }

      if (isAutoRecordingRef.current) {
        return;
      }

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        shouldKeepListeningRef.current = false;
        setWakeWordEnabled(false);
        saveWakeWordEnabled(false);
        setContinuousMode(false);
        saveContinuousMode(false);
        setError('Microphone permission denied. Enable mic access in browser settings or type commands below.');
        setIsPromptOpen(true);
        setIsListening(false);
        return;
      }

      if (event.error === 'language-not-supported' && recognition.lang !== 'en-IN') {
        recognition.lang = 'en-IN';
        setError('Device speech pack unavailable — switched mic to English.');
        setIsListening(false);
        return;
      }

      consecutiveMicErrorsRef.current += 1;
      if (
        event.error === 'no-speech' &&
        shouldKeepListeningRef.current &&
        (wakeWordEnabledRef.current || continuousModeRef.current) &&
        !isPausedRef.current &&
        consecutiveMicErrorsRef.current <= MAX_CONSECUTIVE_MIC_ERRORS &&
        !(typeof document !== 'undefined' && document.hidden)
      ) {
        setIsListening(false);
        window.setTimeout(() => {
          startPassiveRecognitionRef.current();
        }, 350);
        return;
      }

      if (event.error === 'no-speech') {
        setError("I didn't hear anything. Tap the mic and speak clearly, or type below.");
      } else {
        setError(`Voice error (${event.error}). Tap Mic to retry or type below.`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      isRecognitionActive.current = false;
      if (interimTimerRef.current) {
        window.clearTimeout(interimTimerRef.current);
        interimTimerRef.current = null;
      }
      if (!isAutoRecordingRef.current) {
        setIsListening(false);
      }

      // Keep hands-free wake-word / continuous mode alive cleanly while tab is visible
      if (
        shouldKeepListeningRef.current &&
        (wakeWordEnabledRef.current || continuousModeRef.current) &&
        !isPausedRef.current &&
        !isSpeakingRef.current &&
        consecutiveMicErrorsRef.current < MAX_CONSECUTIVE_MIC_ERRORS &&
        !(typeof document !== 'undefined' && document.hidden)
      ) {
        window.setTimeout(() => {
          startPassiveRecognitionRef.current();
        }, 280);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (interimTimerRef.current) {
        window.clearTimeout(interimTimerRef.current);
      }
      if (recognitionRef.current && isRecognitionActive.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      recognitionRef.current = null;
    };
  }, [voiceLangMode, currentLanguage, t]);

  useEffect(() => {
    return () => {
      if (autoClearTimerRef.current !== null) {
        window.clearTimeout(autoClearTimerRef.current);
      }
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
      shouldKeepListeningRef.current = false;
      stopAllCapture(true);
      abortControllerRef.current?.abort('unmount');
      stopVoiceFeedback();
    };
  }, [stopAllCapture]);

  const startAutoAudioCapture = async (soloAudioOnly: boolean) => {
    if (!hasMediaRecorder) return;

    cancelledRecordingRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (hasExecutedUtteranceRef.current || isSpeakingRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }

      mediaStreamRef.current = stream;
      const mimeType = getSupportedAudioMimeType();
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      isAutoRecordingRef.current = true;
      if (soloAudioOnly) {
        setIsListening(true);
        setAssistantMessage(t('listeningAllLangs'));
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const shouldCancel = cancelledRecordingRef.current || hasExecutedUtteranceRef.current;
        const chunks = [...audioChunksRef.current];
        const finalMime = recorder.mimeType || mimeType;
        cleanupAudioResources();
        if (!isRecognitionActive.current) {
          setIsListening(false);
        }

        if (shouldCancel) return;
        const audioBlob = new Blob(chunks, { type: finalMime });
        void processAudioBlobRef.current(audioBlob, finalMime);
      };

      recorder.start(250);

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);
        let speechDetected = false;
        let silenceStart = 0;

        const monitorVolume = () => {
          if (!isAutoRecordingRef.current || recorder.state !== 'recording') return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSquares += norm * norm;
          }
          const rms = Math.sqrt(sumSquares / dataArray.length);
          const now = performance.now();

          if (rms > 0.028) {
            speechDetected = true;
            silenceStart = 0;
          } else if (speechDetected) {
            if (!silenceStart) {
              silenceStart = now;
            } else if (now - silenceStart > 1100) {
              stopAllCapture(false);
              return;
            }
          }

          vadRafRef.current = window.requestAnimationFrame(monitorVolume);
        };

        vadRafRef.current = window.requestAnimationFrame(monitorVolume);
      }

      maxRecordTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          stopAllCapture(false);
        }
      }, 7500);
    } catch {
      cleanupAudioResources();
    }
  };

  const toggleListening = () => {
    setShowModeMenu(false);

    if (!hasSpeechRecognition && !hasMediaRecorder) {
      setIsPromptOpen((prev) => !prev);
      return;
    }

    if (isListening || isRecognitionActive.current || isAutoRecordingRef.current) {
      shouldKeepListeningRef.current = false;
      setIsPaused(false);
      isPausedRef.current = false;
      stopAllCapture(false);
      return;
    }

    stopVoiceFeedback();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsPaused(false);
    isPausedRef.current = false;
    shouldKeepListeningRef.current = true;
    wakeReadyUntilRef.current = Date.now() + 20000;

    setTranscript('');
    setError(null);
    if (!pendingConfirmRef.current && !voiceAgentRef.current?.formSession) {
      setAssistantMessage('');
    }
    hasExecutedUtteranceRef.current = false;
    latestSpeechTextRef.current = '';

    if (voiceLangMode === 'auto') {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
          void startAutoAudioCapture(false);
          return;
        } catch {
          // Fall through to solo audio capture
        }
      }
      void startAutoAudioCapture(true);
      return;
    }

    if (!recognitionRef.current) {
      void startAutoAudioCapture(true);
      return;
    }

    try {
      recognitionRef.current.start();
    } catch {
      setIsListening(false);
      isRecognitionActive.current = false;
    }
  };

  const activeModeMeta =
    MIC_MODE_OPTIONS.find((opt) => opt.code === voiceLangMode) || MIC_MODE_OPTIONS[0];
  const hasAnyMic = hasSpeechRecognition || hasMediaRecorder;
  const activeFormSession = voiceAgent?.formSession ?? null;
  const activeFormStep = activeFormSession ? getCurrentStep(activeFormSession) : null;

  const statusBadgeLabel = useMemo(() => {
    switch (micStatus) {
      case 'standby':
        return t('micStatusStandby');
      case 'listening':
        return voiceLangMode === 'auto' ? t('listeningAllLangs') : t('listeningMsg');
      case 'paused':
        return t('micStatusPaused');
      case 'processing':
        return t('processingMsg');
      case 'executing':
        return t('micStatusExecuting');
      case 'speaking':
        return t('micStatusSpeaking');
      case 'error':
        return t('voiceErrorMsg');
      default:
        return '';
    }
  }, [micStatus, t, voiceLangMode]);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2.5 pointer-events-none">
      {/* Sensitive / Destructive Action Confirmation Card */}
      <AnimatePresence>
        {pendingConfirm && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            className="pointer-events-auto bg-white dark:bg-slate-900 border-2 border-amber-400/70 dark:border-amber-500/50 rounded-2xl shadow-xl p-4 max-w-xs w-full space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                {pendingConfirm.prompt}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingConfirm(null);
                  speakResponse('Cancelled that action.');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <span>{t('cancelBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const cmd = pendingConfirm.command;
                  setPendingConfirm(null);
                  void performCommand(cmd);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('confirmBtn')}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Universal Command + Voice Form + Conversation Card */}
      <AnimatePresence>
        {(isPromptOpen || assistantMessage || error || transcript || activeFormSession) &&
          !pendingConfirm && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              className="pointer-events-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 w-80 sm:w-96 overflow-hidden space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{t('universalAssistantTitle')}</span>
                  </div>
                  {statusBadgeLabel && (
                    <span
                      data-testid="voice-status-badge"
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        micStatus === 'listening'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          : micStatus === 'error'
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          micStatus === 'listening'
                            ? 'bg-rose-500 animate-ping'
                            : micStatus === 'standby'
                              ? 'bg-emerald-500 animate-pulse'
                              : 'bg-current'
                        }`}
                      />
                      <span>{statusBadgeLabel}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleRepeatLast}
                    title={t('repeatLastBtn')}
                    aria-label={t('repeatLastBtn')}
                    className="p-1 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPromptOpen(false);
                      setAssistantMessage('');
                      setTranscript('');
                      setError(null);
                      stopVoiceFeedback();
                    }}
                    aria-label={t('closeLabel')}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Active Voice Form Step Banner */}
              {activeFormSession && (
                <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2 font-bold text-indigo-800 dark:text-indigo-200">
                    <span className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {t('formActiveBanner', {
                          form: activeFormSession.formType.replace('_', ' ').toUpperCase(),
                        })}
                      </span>
                    </span>
                    {activeFormStep && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/70">
                        {activeFormStep.label}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80">
                    {t('formControlsHint')}
                  </p>
                </div>
              )}

              {/* Scrollable Multi-Turn Conversation + Current Status */}
              {(conversationHistory.length > 0 || transcript || assistantMessage || error) && (
                <div className="space-y-2 text-xs max-h-48 overflow-y-auto pr-1">
                  {conversationHistory.slice(-4).map((turn, idx) => (
                    <div
                      key={`${turn.role}-${idx}`}
                      className={
                        turn.role === 'user'
                          ? 'px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                          : 'px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 font-medium leading-relaxed'
                      }
                    >
                      <span className="text-[9px] uppercase tracking-wider font-mono font-bold block opacity-60 mb-0.5">
                        {turn.role === 'user' ? t('youLabel') : 'WorkLink AI'}
                      </span>
                      <span>{turn.text}</span>
                    </div>
                  ))}

                  {transcript &&
                    conversationHistory[conversationHistory.length - 1]?.text !== transcript && (
                      <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200">
                        <span className="text-[9px] uppercase tracking-wider text-slate-400 font-mono font-bold block mb-0.5">
                          {t('youLabel')}
                        </span>
                        <span className="italic">{transcript}</span>
                      </div>
                    )}

                  {assistantMessage &&
                    conversationHistory[conversationHistory.length - 1]?.text !==
                      assistantMessage && (
                      <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-semibold leading-relaxed">
                        {assistantMessage}
                      </div>
                    )}

                  {error && (
                    <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <p className="text-[11px] font-medium">{error}</p>
                    </div>
                  )}
                </div>
              )}

              {isPromptOpen && (
                <form onSubmit={(e) => void handleSubmitTypedPrompt(e)} className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={t('typeCommandPlaceholder')}
                      aria-label={t('universalAssistantTitle')}
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                    <button
                      type="submit"
                      disabled={isProcessing || !textInput.trim()}
                      aria-label={t('confirmBtn')}
                      className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors shrink-0"
                    >
                      {isProcessing ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-snug">
                    {t('assistantTryHint')}
                  </p>
                </form>
              )}
            </motion.div>
          )}
      </AnimatePresence>

      {/* Independent Microphone Language & Hands-Free Mode Menu */}
      <AnimatePresence>
        {showModeMenu && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            className="pointer-events-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2.5 w-64 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 px-2 pt-1 pb-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Continuous Hands-Free
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !continuousMode;
                  setContinuousMode(next);
                  saveContinuousMode(next);
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                  continuousMode
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {continuousMode ? 'ON' : 'OFF'}
              </button>
            </div>

            <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 px-2">
              {t('micLanguageHeading')}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {MIC_MODE_OPTIONS.filter((opt) =>
                opt.code === 'auto' ? hasMediaRecorder || hasSpeechRecognition : hasSpeechRecognition
              ).map((opt) => {
                const isSelected = voiceLangMode === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => handleSelectMicMode(opt.code)}
                    className={`text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      opt.code === 'auto' ? 'col-span-2' : ''
                    } ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Floating Voice Bar */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setIsPromptOpen((prev) => !prev)}
          className={`p-2 rounded-full border shadow-lg transition-colors ${
            isPromptOpen
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
          }`}
          title={t('typeCommandTitle')}
          aria-label={t('openCommandInputAria')}
        >
          <MessageSquare className="w-3.5 h-3.5" />
        </button>

        {hasSpeechRecognition && (
          <button
            type="button"
            onClick={handleToggleWakeWord}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full border shadow-lg text-[11px] font-semibold transition-colors ${
              wakeWordEnabled
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
            }`}
            title={t('wakeWordTitle')}
            aria-label={t('wakeWordLabel')}
          >
            <Radio className="w-3 h-3" />
            <span className="hidden sm:inline">Hey WorkLink</span>
          </button>
        )}

        {(isListening || isPaused) && (
          <button
            type="button"
            onClick={handleTogglePauseResume}
            className="p-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg text-slate-700 dark:text-slate-200 hover:border-amber-500 transition-colors"
            title={isPaused ? t('resumeListeningBtn') : t('pauseListeningBtn')}
            aria-label={isPaused ? t('resumeListeningBtn') : t('pauseListeningBtn')}
          >
            {isPaused ? (
              <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Pause className="w-3.5 h-3.5 text-amber-500" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleTts}
          className="p-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg text-slate-700 dark:text-slate-200 hover:border-emerald-500 transition-colors"
          title={ttsEnabled ? t('muteVoiceTitle') : t('unmuteVoiceTitle')}
          aria-label={ttsEnabled ? t('muteVoiceTitle') : t('unmuteVoiceTitle')}
        >
          {ttsEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>

        {hasAnyMic && (
          <button
            type="button"
            onClick={() => setShowModeMenu((prev) => !prev)}
            disabled={isProcessing}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 transition-colors"
            title={t('chooseMicLangTitle')}
          >
            <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{activeModeMeta.short}</span>
          </button>
        )}

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={toggleListening}
          disabled={isProcessing}
          className={`w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all ${
            micStatus === 'listening'
              ? 'bg-rose-500 ring-4 ring-rose-500/20 animate-pulse'
              : micStatus === 'standby'
                ? 'bg-emerald-700 ring-4 ring-emerald-500/25 text-white'
                : isProcessing || isExecuting
                  ? 'bg-slate-200 dark:bg-slate-800'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
          title={
            hasAnyMic
              ? t('voiceAssistantModeTitle', { mode: activeModeMeta.label })
              : t('openAssistantTitle')
          }
          aria-label={isListening ? t('stopVoiceAria') : t('startVoiceAria')}
        >
          {isProcessing || isExecuting ? (
            <RefreshCw className="w-6 h-6 animate-spin text-slate-500" />
          ) : isListening ? (
            isAutoRecordingRef.current && !hasSpeechRecognition ? (
              <Square className="w-5 h-5 text-white fill-white" />
            ) : (
              <MicOff className="w-6 h-6 text-white" />
            )
          ) : (
            <Mic className="w-6 h-6 text-white" />
          )}
        </motion.button>
      </div>
    </div>
  );
};
