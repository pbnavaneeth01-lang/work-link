/**
 * @file LiveVoiceGateway.ts
 * @description Bidirectional WebSocket gateway bridging browser audio streams to
 * Gemini Live API (`gemini-3.8-live`) on the Express HTTP server (`/api/live`).
 * Uses `noServer: true` so unrelated upgrade requests (e.g. Vite HMR) are never disturbed,
 * authenticates upgrades via Firebase ID token, enforces maxPayload, and bounds session lifetime.
 */

import type { Server as HttpServer, IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, type LiveServerMessage } from '@google/genai';
import { getGeminiClient, WORKLINK_MODELS } from '../lib/geminiClient.ts';
import { verifyFirebaseIdToken } from '../middleware/authMiddleware.ts';

interface ClientControlPayload {
  type: 'start' | 'audio' | 'text' | 'audioEnd' | 'stop';
  data?: string;
  text?: string;
  portalMode?: 'worker' | 'employer';
  language?: string;
  city?: string;
}

const MAX_SESSION_MS = 10 * 60 * 1000;

export function attachLiveVoiceGateway(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 256 * 1024,
  });

  httpServer.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    let pathname = '';
    let token = '';
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      pathname = url.pathname;
      token = url.searchParams.get('token') || '';
    } catch {
      return;
    }

    // Only intercept `/api/live`; leave Vite and any other upgrade paths completely untouched
    if (pathname !== '/api/live') {
      return;
    }

    if (!token && typeof request.headers.authorization === 'string') {
      const header = request.headers.authorization;
      if (header.startsWith('Bearer ')) {
        token = header.slice('Bearer '.length).trim();
      }
    }

    void verifyFirebaseIdToken(token).then((decoded) => {
      if (!decoded) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    });
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getGeminiClient>['live']['connect']>> | null =
      null;
    let isClosing = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const sessionTimer = setTimeout(() => {
      sendJson({ type: 'error', message: 'Live voice session reached 10-minute limit.' });
      try {
        liveSession?.close();
      } catch {
        // Ignore close error
      }
      clientWs.close(1000, 'Session timeout');
    }, MAX_SESSION_MS);

    const connectLiveSession = async (opts?: {
      portalMode?: 'worker' | 'employer';
      language?: string;
      city?: string;
    }) => {
      if (liveSession) return;
      try {
        const ai = getGeminiClient();
        const roleNote =
          opts?.portalMode === 'employer'
            ? 'helping an Employer hire daily/shift workers and manage payouts'
            : 'helping a Worker find nearby daily shifts, check safety gear, and verify wages';

        const session = await ai.live.connect({
          model: WORKLINK_MODELS.LIVE_VOICE,
          callbacks: {
            onopen: () => {
              sendJson({ type: 'ready', model: WORKLINK_MODELS.LIVE_VOICE });
            },
            onmessage: (message: LiveServerMessage) => {
              const sc = message.serverContent;
              if (!sc) return;

              if (sc.interrupted) {
                sendJson({ type: 'interrupted' });
              }
              if (sc.inputTranscription?.text) {
                sendJson({ type: 'inputTranscript', text: sc.inputTranscription.text });
              }
              if (sc.outputTranscription?.text) {
                sendJson({ type: 'outputTranscript', text: sc.outputTranscription.text });
              }

              const parts = sc.modelTurn?.parts || [];
              for (const part of parts) {
                if (part.inlineData?.data) {
                  sendJson({
                    type: 'audio',
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                  });
                }
                if (part.text) {
                  sendJson({ type: 'text', text: part.text });
                }
              }

              if (sc.turnComplete) {
                sendJson({ type: 'turnComplete' });
              }
            },
            onerror: (err: unknown) => {
              const msg =
                process.env.NODE_ENV === 'production'
                  ? 'Live session encountered an upstream error.'
                  : err instanceof Error
                    ? err.message
                    : 'Live session error';
              sendJson({ type: 'error', message: msg });
            },
            onclose: () => {
              liveSession = null;
              if (!isClosing) {
                sendJson({ type: 'closed' });
              }
            },
          },
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Aoede' },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: `You are WorkLink Live Voice Assistant ${roleNote} in ${
              (opts?.city || 'Mumbai').slice(0, 60)
            }. Speak naturally, concisely, and warmly in short spoken sentences. Supported language code: ${
              (opts?.language || 'en').slice(0, 12)
            }.`,
          },
        });

        liveSession = session;
      } catch (err: unknown) {
        const msg =
          process.env.NODE_ENV === 'production'
            ? 'Unable to connect to Live Voice service.'
            : err instanceof Error
              ? err.message
              : 'Failed to connect Live API';
        sendJson({ type: 'error', message: msg });
      }
    };

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as ClientControlPayload;
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'start') {
          await connectLiveSession({
            portalMode: msg.portalMode === 'employer' ? 'employer' : 'worker',
            language: typeof msg.language === 'string' ? msg.language : 'en',
            city: typeof msg.city === 'string' ? msg.city : 'Mumbai',
          });
        } else if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
          if (!liveSession) await connectLiveSession();
          liveSession?.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          if (!liveSession) await connectLiveSession();
          liveSession?.sendRealtimeInput({ text: msg.text.trim().slice(0, 2000) });
        } else if (msg.type === 'audioEnd') {
          liveSession?.sendRealtimeInput({ audioStreamEnd: true });
        } else if (msg.type === 'stop') {
          liveSession?.close();
          liveSession = null;
        }
      } catch (err: unknown) {
        const details =
          process.env.NODE_ENV === 'production'
            ? 'Malformed Live message'
            : err instanceof Error
              ? err.message
              : 'Malformed Live message';
        sendJson({ type: 'error', message: details });
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      clearTimeout(sessionTimer);
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
      liveSession = null;
    });
  });

  return wss;
}
