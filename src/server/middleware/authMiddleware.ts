/**
 * @file authMiddleware.ts
 * @description Server-side Firebase ID token verification (projectId-only init, no IAM required)
 * and per-user AI endpoint rate limiting.
 */

import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { getApps, getApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import rateLimit from 'express-rate-limit';

export interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

function resolveFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (
      parsed.projectId &&
      !parsed.projectId.includes('remixed-project-id') &&
      !parsed.projectId.includes('YOUR_')
    ) {
      return parsed.projectId;
    }
  } catch {
    // Fall back to environment variable if config file is unavailable
  }
  return process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '';
}

function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  const projectId = resolveFirebaseProjectId();
  return projectId ? initializeApp({ projectId }) : initializeApp();
}

/**
 * Verifies a Firebase ID token cleanly without requiring Cloud IAM (`checkRevoked` is omitted).
 * Returns null if the token is missing, malformed, or expired.
 */
export async function verifyFirebaseIdToken(
  token: string | null | undefined
): Promise<DecodedIdToken | null> {
  if (!token || typeof token !== 'string' || token.trim().length < 20) {
    return null;
  }
  try {
    const app = getFirebaseAdminApp();
    return await getAuth(app).verifyIdToken(token.trim());
  } catch {
    return null;
  }
}

/** Express middleware requiring a valid `Authorization: Bearer <idToken>` Firebase Auth token. */
export async function requireFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required',
      details: 'Sign in with Firebase Auth to access WorkLink AI and geocoding endpoints.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const decoded = await verifyFirebaseIdToken(token);
  if (!decoded) {
    res.status(401).json({
      error: 'Invalid or expired authentication token',
      details: 'Please refresh your session or sign in again.',
    });
    return;
  }

  (req as AuthenticatedRequest).authUser = decoded;
  next();
}

/** Per-authenticated-user rate limiter (30 requests/minute) for AI and geocoding endpoints. */
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authReq = req as AuthenticatedRequest;
    return authReq.authUser?.uid ? `uid:${authReq.authUser.uid}` : 'unauthenticated';
  },
  message: {
    error: 'Too many requests',
    details: 'Rate limit exceeded (30 requests per minute). Please wait a moment and try again.',
  },
});
