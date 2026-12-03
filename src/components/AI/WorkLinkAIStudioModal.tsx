/**
 * @file WorkLinkAIStudioModal.tsx
 * @description Unified WorkLink Gemini AI Studio workspace featuring 3 dedicated tabs:
 *  1) Multi-Turn Chatbot (`gemini-4-hydrogen` / `gemini-3.1-flash-lite`) with Search & Maps Grounding
 *  2) Real-Time Live Voice Conversations (`gemini-3.8-live`) over `/api/live` WebSocket (16kHz in / 24kHz out)
 *  3) Multilingual Audio Dictation & Transcription (`gemini-3.5-transcribe`)
 */

import React, { useState, useEffect, useRef } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  auth,
  getAuthIdToken,
  loadUserChatsFromFirestore,
  saveUserChatToFirestore,
  saveTranscriptionToFirestore,
} from '../../lib/firebase';
import { getDefaultCityCoords } from '../../lib/geoUtils';
import type {
  AIChatMessage,
  AIChatMode,
  MapsGroundingSource,
  WebGroundingSource,
} from '../../types';
import {
  X,
  Send,
  Sparkles,
  Globe,
  MapPin,
  Brain,
  Zap,
  MessageSquare,
  Radio,
  FileAudio,
  Mic,
  MicOff,
  Square,
  Upload,
  Copy,
  Bookmark,
  ExternalLink,
  Loader2,
  Trash2,
} from 'lucide-react';

type AIStudioTab = 'chat' | 'live' | 'transcribe';

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToInt16(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

function downsampleTo16kPcm(float32: Float32Array, sourceRate: number): Int16Array {
  if (sourceRate === 16000) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const clamped = Math.max(-1, Math.min(1, float32[i]));
      out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return out;
  }
  const ratio = sourceRate / 16000;
  const newLength = Math.max(1, Math.round(float32.length / ratio));
  const result = new Int16Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(float32.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += float32[j];
      count++;
    }
    const avg = count > 0 ? sum / count : float32[start] || 0;
    const clamped = Math.max(-1, Math.min(1, avg));
    result[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return result;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = typeof reader.result === 'string' ? reader.result : '';
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file'));
    reader.readAsDataURL(blob);
  });
}

export const WorkLinkAIStudioModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AIStudioTab;
}> = ({ isOpen, onClose, initialTab = 'chat' }) => {
  const { currentUser, portalMode, setSearchQuery, showToast, userCoords, selectedCity } =
    useWorkLink();
  const { currentLanguage } = useLanguage();

  const [activeTab, setActiveTab] = useState<AIStudioTab>(initialTab);
  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  // ---------------------------------------------------------------------------
  // TAB 1: Multi-Turn Chatbot + Search Grounding + Maps Grounding
  // ---------------------------------------------------------------------------
  const storageKey = `worklink_ai_chats_${currentUser?.uid || 'guest'}`;
  const [chatMode, setChatMode] = useState<AIChatMode>('general');
  const [messages, setMessages] = useState<AIChatMessage[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as AIChatMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Sync Firestore chat history when Firebase-signed-in
  useEffect(() => {
    if (!isOpen || !auth.currentUser) return;
    loadUserChatsFromFirestore(auth.currentUser.uid)
      .then((cloudChats) => {
        if (cloudChats.length > 0) {
          setMessages(cloudChats as AIChatMessage[]);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota issues
    }
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, storageKey]);

  const sendChatMessage = async (overrideText?: string, overrideMode?: AIChatMode) => {
    const text = (overrideText ?? chatInput).trim();
    const targetMode = overrideMode || chatMode;
    if (!text || isSendingChat) return;

    const idToken = await getAuthIdToken();
    if (!idToken) {
      showToast('Sign in with Firebase (Google or Email) to use WorkLink AI Chat.', 'warning');
      return;
    }

    const userMsg: AIChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      text,
      mode: targetMode,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setChatInput('');
    setIsSendingChat(true);

    if (auth.currentUser) {
      void saveUserChatToFirestore({
        ...userMsg,
        uid: auth.currentUser.uid,
      }).catch(() => {});
    }

    const activeCity = userCoords?.addressName || selectedCity || currentUser?.locationCity || 'Mumbai';
    const fallbackCityCoords = getDefaultCityCoords(selectedCity || currentUser?.locationCity);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          mode: targetMode,
          portalMode,
          language: currentLanguage,
          city: activeCity,
          lat: userCoords?.lat ?? fallbackCityCoords.lat,
          lng: userCoords?.lng ?? fallbackCityCoords.lng,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { details?: string; error?: string };
        throw new Error(err.details || err.error || 'AI Chat request failed');
      }

      const data = (await res.json()) as {
        text: string;
        webSources?: WebGroundingSource[];
        mapSources?: MapsGroundingSource[];
      };

      const modelMsg: AIChatMessage = {
        id: `msg_${Date.now()}_m`,
        role: 'model',
        text: data.text,
        mode: targetMode,
        createdAt: new Date().toISOString(),
        webSources: data.webSources,
        mapSources: data.mapSources,
      };

      setMessages((prev) => [...prev, modelMsg]);

      if (auth.currentUser) {
        void saveUserChatToFirestore({
          ...modelMsg,
          uid: auth.currentUser.uid,
        }).catch(() => {});
      }
    } catch (err: unknown) {
      const details = err instanceof Error ? err.message : 'Unable to reach AI advisor.';
      showToast(details, 'error');
    } finally {
      setIsSendingChat(false);
    }
  };

  // ---------------------------------------------------------------------------
  // TAB 2: Real-Time Live Voice API (WebSocket /api/live + 16kHz/24kHz PCM)
  // ---------------------------------------------------------------------------
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [liveMuted, setLiveMuted] = useState(false);
  const [liveTurns, setLiveTurns] = useState<Array<{ who: 'you' | 'ai'; text: string }>>([]);
  const [liveQuickText, setLiveQuickText] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const playCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const isMutedRef = useRef(false);
  isMutedRef.current = liveMuted;

  const stopScheduledAudio = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    });
    activeSourcesRef.current = [];
    if (playCtxRef.current) {
      nextPlayTimeRef.current = playCtxRef.current.currentTime;
    }
  };

  const disconnectLiveVoice = () => {
    stopScheduledAudio();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    if (playCtxRef.current) {
      playCtxRef.current.close().catch(() => {});
      playCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'stop' }));
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setLiveStatus('idle');
  };

  useEffect(() => {
    return () => disconnectLiveVoice();
  }, []);

  useEffect(() => {
    if (!isOpen && liveStatus !== 'idle') {
      disconnectLiveVoice();
    }
  }, [isOpen]);

  const schedulePcm24kPlayback = (base64Pcm: string) => {
    const ctx = playCtxRef.current;
    if (!ctx) return;

    const pcm16 = base64ToInt16(base64Pcm);
    if (pcm16.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, pcm16.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcm16.length; i++) {
      channelData[i] = pcm16[i] / 0x8000;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  };

  const connectLiveVoice = async () => {
    if (liveStatus === 'connected' || liveStatus === 'connecting') return;
    const idToken = await getAuthIdToken();
    if (!idToken) {
      showToast('Sign in with Firebase (Google or Email) to use Live Voice AI.', 'warning');
      return;
    }

    setLiveStatus('connecting');
    setLiveTurns([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API unsupported');

      const micCtx = new AudioCtx();
      micCtxRef.current = micCtx;
      const playCtx = new AudioCtx({ sampleRate: 24000 });
      playCtxRef.current = playCtx;
      nextPlayTimeRef.current = playCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${proto}//${window.location.host}/api/live?token=${encodeURIComponent(idToken)}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            portalMode,
            language: currentLanguage,
            city: currentUser?.locationCity || 'Mumbai',
          })
        );

        const sourceNode = micCtx.createMediaStreamSource(stream);
        const processor = micCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) return;
          const floatSamples = ev.inputBuffer.getChannelData(0);
          const pcm16 = downsampleTo16kPcm(floatSamples, micCtx.sampleRate);
          ws.send(
            JSON.stringify({
              type: 'audio',
              data: int16ToBase64(pcm16),
            })
          );
        };

        sourceNode.connect(processor);
        processor.connect(micCtx.destination);
      };

      ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data)) as {
          type: string;
          data?: string;
          text?: string;
          message?: string;
        };

        if (msg.type === 'ready') {
          setLiveStatus('connected');
        } else if (msg.type === 'audio' && msg.data) {
          schedulePcm24kPlayback(msg.data);
        } else if (msg.type === 'interrupted') {
          stopScheduledAudio();
        } else if (msg.type === 'inputTranscript' && msg.text) {
          setLiveTurns((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.who === 'you') {
              return [...prev.slice(0, -1), { who: 'you', text: `${last.text} ${msg.text}` }];
            }
            return [...prev, { who: 'you', text: msg.text! }];
          });
        } else if (msg.type === 'outputTranscript' && msg.text) {
          setLiveTurns((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.who === 'ai') {
              return [...prev.slice(0, -1), { who: 'ai', text: `${last.text} ${msg.text}` }];
            }
            return [...prev, { who: 'ai', text: msg.text! }];
          });
        } else if (msg.type === 'error') {
          showToast(msg.message || 'Live voice connection error', 'error');
          setLiveStatus('error');
        }
      };

      ws.onerror = () => {
        setLiveStatus('error');
        showToast('WebSocket connection error on Live Voice.', 'error');
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          setLiveStatus('idle');
        }
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      showToast(msg, 'error');
      disconnectLiveVoice();
    }
  };

  // ---------------------------------------------------------------------------
  // TAB 3: Audio Transcription (gemini-3.5-transcribe)
  // ---------------------------------------------------------------------------
  const [isRecordingTx, setIsRecordingTx] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribedText, setTranscribedText] = useState('');
  const txRecorderRef = useRef<MediaRecorder | null>(null);
  const txStreamRef = useRef<MediaStream | null>(null);
  const txChunksRef = useRef<Blob[]>([]);

  const submitAudioForTranscription = async (blob: Blob, mimeType: string) => {
    const idToken = await getAuthIdToken();
    if (!idToken) {
      showToast('Sign in with Firebase (Google or Email) to transcribe audio.', 'warning');
      return;
    }

    setIsTranscribing(true);
    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          languageHint: currentLanguage,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { details?: string; error?: string };
        throw new Error(err.details || err.error || 'Transcription failed');
      }
      const data = (await res.json()) as { text: string };
      setTranscribedText(data.text || '(No speech detected)');
      showToast('Audio transcribed via Gemini 3.5 Transcribe!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to transcribe audio';
      showToast(msg, 'error');
    } finally {
      setIsTranscribing(false);
    }
  };

  const toggleRecordingTranscription = async () => {
    if (isRecordingTx && txRecorderRef.current) {
      txRecorderRef.current.stop();
      setIsRecordingTx(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      txStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      txRecorderRef.current = recorder;
      txChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) txChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const chunks = [...txChunksRef.current];
        txStreamRef.current?.getTracks().forEach((t) => t.stop());
        txStreamRef.current = null;
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
        void submitAudioForTranscription(blob, recorder.mimeType || mimeType);
      };

      recorder.start(250);
      setIsRecordingTx(true);
    } catch {
      showToast('Microphone permission is required for dictation.', 'error');
    }
  };

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void submitAudioForTranscription(file, file.type || 'audio/mp3');
    e.target.value = '';
  };

  const handleSaveNoteToCloud = async () => {
    if (!transcribedText.trim()) return;
    if (!auth.currentUser) {
      showToast('Sign in with Google to save transcription notes to Firestore.', 'info');
      return;
    }
    try {
      await saveTranscriptionToFirestore({
        id: `tx_${Date.now()}`,
        uid: auth.currentUser.uid,
        text: transcribedText.trim(),
        languageHint: currentLanguage,
        createdAt: new Date().toISOString(),
      });
      showToast('Transcription note saved to Firestore!', 'success');
    } catch {
      showToast('Could not save transcription right now.', 'error');
    }
  };

  if (!isOpen) return null;

  const starterPrompts =
    portalMode === 'employer'
      ? [
          {
            label: 'Minimum Wage Rates (Search)',
            mode: 'search' as AIChatMode,
            text: `What are the latest statutory minimum daily wages for construction and warehouse workers in ${currentUser?.locationCity || 'Mumbai'}?`,
          },
          {
            label: 'Nearby Hardware & Gear (Maps)',
            mode: 'maps' as AIChatMode,
            text: 'Find nearby wholesale safety gear shops, hardware stores, and metro hubs for our worksite crew.',
          },
          {
            label: 'Site Shift Checklist (Deep)',
            mode: 'deep' as AIChatMode,
            text: 'Give me a practical 6-point safety briefing & UPI payout verification checklist for hiring 10 daily-wage workers.',
          },
        ]
      : [
          {
            label: 'Daily Wage Benchmarks (Search)',
            mode: 'search' as AIChatMode,
            text: `What is the typical daily wage rate for warehouse packers and construction helpers in ${currentUser?.locationCity || 'Mumbai'} right now?`,
          },
          {
            label: 'Transit & Canteens (Maps)',
            mode: 'maps' as AIChatMode,
            text: 'Locate the nearest railway/metro stations, affordable worker canteens, and hospitals around here.',
          },
          {
            label: 'Protect My UPI Pay (Fast)',
            mode: 'fast' as AIChatMode,
            text: 'How do I make sure an employer pays me safely on the same day via UPI?',
          },
        ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full h-[88vh] max-h-[780px] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
                WorkLink Gemini AI Hub
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Multi-Turn Chat · Live Voice · Search &amp; Maps Grounding · Transcription
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Hub"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              activeTab === 'chat'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WorkLink Chatbot</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              activeTab === 'live'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Real-Time Live Voice</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transcribe')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              activeTab === 'transcribe'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <FileAudio className="w-3.5 h-3.5" />
            <span>Audio Transcriber</span>
          </button>
        </div>

        {/* TAB 1: CHATBOT + SEARCH & MAPS GROUNDING */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Mode Selector Bar */}
            <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'general', label: 'Advisor (Hydrogen)', icon: Sparkles },
                    { id: 'deep', label: 'Deep Think', icon: Brain },
                    { id: 'fast', label: 'Fast (Flash-Lite)', icon: Zap },
                    { id: 'search', label: 'Google Search', icon: Globe },
                    { id: 'maps', label: 'Google Maps', icon: MapPin },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setChatMode(m.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                        chatMode === m.id
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="text-[11px] text-slate-400 hover:text-rose-500 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {/* Scrollable Messages */}
            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4 py-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-slate-700 dark:text-slate-200">
                    Ask WorkLink AI anything about daily-wage jobs, state labor rules, UPI payment safety, site readiness, or nearby transit &amp; hardware shops.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {starterPrompts.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setChatMode(p.mode);
                          void sendChatMessage(p.text, p.mode);
                        }}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:border-emerald-500 text-left space-y-1 transition-all"
                      >
                        <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          {p.label}
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 line-clamp-3">
                          {p.text}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {msg.text}

                      {/* Clickable Google Search Grounding Sources */}
                      {msg.webSources && msg.webSources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Globe className="w-3 h-3 text-emerald-500" />
                            <span>Verified Web Sources</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.webSources.map((src, idx) => (
                              <a
                                key={idx}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline"
                              >
                                <span className="truncate max-w-[200px]">{src.title}</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Clickable Google Maps Grounding Place Links */}
                      {msg.mapSources && msg.mapSources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-indigo-400" />
                            <span>Google Maps Places</span>
                          </div>
                          <div className="space-y-1.5">
                            {msg.mapSources.map((mp, idx) => (
                              <div
                                key={idx}
                                className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                              >
                                <a
                                  href={mp.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                                >
                                  <span>{mp.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                                {mp.reviewSnippets?.[0] && (
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    “{mp.reviewSnippets[0]}”
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {isSendingChat && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>Thinking with Gemini...</span>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendChatMessage();
              }}
              className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Ask WorkLink AI (${chatMode} mode)...`}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <button
                type="submit"
                disabled={isSendingChat || !chatInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: REAL-TIME VOICE CONVERSATIONS (LIVE API) */}
        {activeTab === 'live' && (
          <div className="flex-1 flex flex-col justify-between p-5 min-h-0 space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Gemini Live Audio Assistant (16kHz Mic ↔ 24kHz Voice)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Speak naturally in real time. You can interrupt the assistant anytime while it speaks.
                </div>
              </div>

              <div className="flex items-center gap-2">
                {liveStatus === 'connected' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setLiveMuted((m) => !m)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                        liveMuted
                          ? 'bg-amber-500/15 border-amber-500 text-amber-500'
                          : 'bg-slate-800 text-white border-slate-700'
                      }`}
                    >
                      {liveMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      <span>{liveMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={disconnectLiveVoice}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>End Voice Session</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={liveStatus === 'connecting'}
                    onClick={() => void connectLiveVoice()}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2"
                  >
                    {liveStatus === 'connecting' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Radio className="w-4 h-4" />
                    )}
                    <span>
                      {liveStatus === 'connecting'
                        ? 'Connecting Live API...'
                        : 'Start Live Voice Conversation'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Transcript Feed */}
            <div className="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-white dark:bg-slate-950/30">
              {liveTurns.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2 py-8">
                  <Radio className="w-8 h-8 text-emerald-500/70" />
                  <p>
                    {liveStatus === 'connected'
                      ? 'Connected! Start speaking — your words and spoken reply transcripts appear here.'
                      : 'Click "Start Live Voice Conversation" to begin a hands-free real-time dialogue.'}
                  </p>
                </div>
              ) : (
                liveTurns.map((turn, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl text-xs max-w-[85%] ${
                      turn.who === 'you'
                        ? 'ml-auto bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <div className="text-[10px] uppercase font-bold opacity-75 mb-0.5">
                      {turn.who === 'you' ? 'You' : 'WorkLink Live'}
                    </div>
                    <div>{turn.text}</div>
                  </div>
                ))
              )}
            </div>

            {liveStatus === 'connected' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const txt = liveQuickText.trim();
                  if (!txt || !wsRef.current) return;
                  wsRef.current.send(JSON.stringify({ type: 'text', text: txt }));
                  setLiveTurns((prev) => [...prev, { who: 'you', text: txt }]);
                  setLiveQuickText('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={liveQuickText}
                  onChange={(e) => setLiveQuickText(e.target.value)}
                  placeholder="Or type a message into the live voice session..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                >
                  Send
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: AUDIO TRANSCRIPTION (gemini-3.5-transcribe) */}
        {activeTab === 'transcribe' && (
          <div className="flex-1 p-5 flex flex-col justify-between gap-4 min-h-0">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Record speech in any supported Indian language or upload an audio clip to generate an accurate verbatim transcript using <span className="font-mono font-bold">gemini-3.5-transcribe</span>.
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={() => void toggleRecordingTranscription()}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                    isRecordingTx
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {isRecordingTx ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop &amp; Transcribe Recording</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>Record Microphone Clip</span>
                    </>
                  )}
                </button>

                <label className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>Upload Audio File</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleUploadAudioFile}
                    className="hidden"
                  />
                </label>

                {isTranscribing && (
                  <span className="text-xs text-emerald-500 flex items-center gap-1.5 font-medium">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Transcribing audio...
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0 space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Transcribed Output
              </label>
              <textarea
                value={transcribedText}
                onChange={(e) => setTranscribedText(e.target.value)}
                placeholder="Your speech-to-text transcript will appear here..."
                className="flex-1 w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!transcribedText.trim()}
                  onClick={() => {
                    navigator.clipboard.writeText(transcribedText);
                    showToast('Transcript copied to clipboard.', 'success');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>

                <button
                  type="button"
                  disabled={!transcribedText.trim()}
                  onClick={() => void handleSaveNoteToCloud()}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Bookmark className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Save to Firestore</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!transcribedText.trim()}
                  onClick={() => {
                    setSearchQuery(transcribedText.trim());
                    showToast(`Applied transcript to job search`, 'info');
                    onClose();
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  Search Jobs with Text
                </button>

                <button
                  type="button"
                  disabled={!transcribedText.trim()}
                  onClick={() => {
                    setActiveTab('chat');
                    void sendChatMessage(transcribedText.trim(), 'general');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                >
                  Ask Chatbot About This
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
