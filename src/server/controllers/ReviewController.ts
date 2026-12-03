/**
 * @file ReviewController.ts
 * @description Server-side validation controller for WorkLink proof-image reviews and
 * admin moderation decisions. Uses verified Firebase ID tokens and forwards the caller's
 * own Bearer token to Firestore REST (never requires IAM/Starter-Tier Admin SDK DB calls).
 */

import fs from 'fs';
import path from 'path';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import type { ProofImageMeta, ReviewVerificationStatus } from '../../types.ts';

const ADMIN_EMAIL = 'synergicsquad237@gmail.com';
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readFirebaseConfig(): { projectId: string; databaseId: string } {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    return {
      projectId: parsed.projectId || process.env.FIREBASE_PROJECT_ID || '',
      databaseId: parsed.firestoreDatabaseId || '(default)',
    };
  } catch {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID || '',
      databaseId: '(default)',
    };
  }
}

function extractStringField(
  fields: Record<string, { stringValue?: string }> | undefined,
  key: string
): string {
  return fields?.[key]?.stringValue ?? '';
}

async function fetchFirestoreDocWithUserToken(
  collectionPath: string,
  docId: string,
  authHeader: string
): Promise<{ ok: boolean; status: number; fields?: Record<string, { stringValue?: string }> }> {
  const { projectId, databaseId } = readFirebaseConfig();
  if (!projectId) {
    return { ok: false, status: 500 };
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${collectionPath}/${encodeURIComponent(
    docId
  )}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      headers: { Authorization: authHeader },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    const payload = (await res.json()) as { fields?: Record<string, { stringValue?: string }> };
    return { ok: true, status: 200, fields: payload.fields };
  } catch {
    return { ok: false, status: 503 };
  }
}

export function detectImageMagicFormat(
  bytes: Uint8Array
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export async function verifyUploadedStorageObjectIsRealImage(
  img: ProofImageMeta
): Promise<{ ok: boolean; status?: number; reason?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(img.url, {
      method: 'GET',
      headers: { Range: 'bytes=0-63' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        status: 400,
        reason: `Proof image "${img.fileName}" does not exist or could not be accessed in Firebase Storage.`,
      };
    }

    const rawContentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (rawContentType && !ALLOWED_IMAGE_TYPES.has(rawContentType)) {
      return {
        ok: false,
        status: 400,
        reason: `Proof image "${img.fileName}" returned invalid content type (${rawContentType}). Real JPG, PNG, or WEBP is required.`,
      };
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0) {
      return {
        ok: false,
        status: 400,
        reason: `Uploaded proof image "${img.fileName}" in Firebase Storage is empty.`,
      };
    }

    const magicFormat = detectImageMagicFormat(bytes);
    if (!magicFormat) {
      return {
        ok: false,
        status: 400,
        reason: `Uploaded proof image "${img.fileName}" failed real image signature verification.`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 503,
      reason: `Unable to verify uploaded proof image "${img.fileName}" in Firebase Storage right now.`,
    };
  }
}

export function validateProofImagesPayload(
  proofImages: unknown,
  reviewerUid: string,
  applicationId: string
): { valid: boolean; reason?: string; sanitized?: ProofImageMeta[] } {
  if (!Array.isArray(proofImages) || proofImages.length < 1 || proofImages.length > 5) {
    return {
      valid: false,
      reason: 'Between 1 and 5 uploaded proof images are required to submit a review.',
    };
  }

  const sanitized: ProofImageMeta[] = [];
  const seenPaths = new Set<string>();
  const expectedPrefix = `reviews/${reviewerUid}/${applicationId}/`;

  for (const item of proofImages) {
    if (!item || typeof item !== 'object') {
      return { valid: false, reason: 'Invalid proof image metadata item.' };
    }
    const candidate = item as Record<string, unknown>;
    const url = typeof candidate.url === 'string' ? candidate.url.trim() : '';
    const storagePath =
      typeof candidate.storagePath === 'string' ? candidate.storagePath.trim() : '';
    const fileName = typeof candidate.fileName === 'string' ? candidate.fileName.trim() : '';
    const contentType =
      typeof candidate.contentType === 'string' ? candidate.contentType.trim().toLowerCase() : '';
    const sizeBytes = typeof candidate.sizeBytes === 'number' ? candidate.sizeBytes : NaN;

    if (
      !url.startsWith('https://firebasestorage.googleapis.com/') &&
      !url.startsWith('https://storage.googleapis.com/')
    ) {
      return {
        valid: false,
        reason: 'Proof images must be uploaded to Firebase Storage first.',
      };
    }
    if (/\.svg([?#].*)?$/i.test(url) || /\.svg$/i.test(storagePath) || /\.svg$/i.test(fileName)) {
      return {
        valid: false,
        reason: 'SVG files are not allowed. Upload a real JPG, PNG, or WEBP proof photo.',
      };
    }
    if (!storagePath.startsWith(expectedPrefix) || storagePath.includes('..')) {
      return {
        valid: false,
        reason: 'Proof image Storage path does not match the authenticated user and shift.',
      };
    }
    if (seenPaths.has(storagePath)) {
      return {
        valid: false,
        reason: 'Duplicate proof image entries are not allowed.',
      };
    }
    seenPaths.add(storagePath);

    if (!url.includes(encodeURIComponent(storagePath)) && !url.includes(storagePath)) {
      return {
        valid: false,
        reason: 'Proof image URL does not match its declared Firebase Storage path.',
      };
    }
    if (!fileName || fileName.length > 160) {
      return { valid: false, reason: 'Proof image filename is invalid.' };
    }
    if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
      return {
        valid: false,
        reason: 'Unsupported proof image format. Allowed: JPG, JPEG, PNG, WEBP.',
      };
    }
    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        reason: 'Each proof image must be larger than 0 bytes and at most 5 MB.',
      };
    }

    sanitized.push({ url, storagePath, fileName, contentType, sizeBytes });
  }

  return { valid: true, sanitized };
}

export class ReviewController {
  public async handleValidateReview(req: AuthenticatedRequest, res: Response): Promise<Response> {
    const authUser = req.authUser;
    const authHeader = req.headers.authorization || '';
    if (!authUser || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const body = (req.body ?? {}) as {
      applicationId?: unknown;
      jobId?: unknown;
      reviewerRole?: unknown;
      revieweeUid?: unknown;
      rating?: unknown;
      comment?: unknown;
      proofImages?: unknown;
    };

    const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    const reviewerRole = body.reviewerRole;
    const revieweeUid = typeof body.revieweeUid === 'string' ? body.revieweeUid.trim() : '';
    const rating = typeof body.rating === 'number' ? body.rating : NaN;
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

    if (!VALID_ID_RE.test(applicationId) || !VALID_ID_RE.test(jobId) || !VALID_ID_RE.test(revieweeUid)) {
      return res.status(400).json({ error: 'Invalid applicationId, jobId, or revieweeUid.' });
    }
    if (reviewerRole !== 'worker' && reviewerRole !== 'employer') {
      return res.status(400).json({ error: 'reviewerRole must be worker or employer.' });
    }
    if (revieweeUid === authUser.uid) {
      return res.status(400).json({ error: 'You cannot submit a review for yourself.' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }
    if (comment.length < 3 || comment.length > 1000) {
      return res.status(400).json({ error: 'Review comment must be between 3 and 1000 characters.' });
    }

    const imageCheck = validateProofImagesPayload(body.proofImages, authUser.uid, applicationId);
    if (!imageCheck.valid || !imageCheck.sanitized) {
      return res.status(400).json({ error: imageCheck.reason });
    }

    // Verify application existence, completed status, and participant ownership via Firestore REST
    const appDoc = await fetchFirestoreDocWithUserToken('applications', applicationId, authHeader);
    if (!appDoc.ok || !appDoc.fields) {
      if (appDoc.status === 404 || appDoc.status === 403) {
        return res.status(403).json({
          error: 'Shift application not found or you are not a participant in this shift.',
        });
      }
      return res.status(503).json({
        error: 'Unable to verify shift completion status right now. Please try again.',
      });
    }

    const appStatus = extractStringField(appDoc.fields, 'status');
    const appJobId = extractStringField(appDoc.fields, 'jobId');
    const appWorkerUid = extractStringField(appDoc.fields, 'workerUid');
    const appEmployerUid = extractStringField(appDoc.fields, 'employerId');

    if (appStatus !== 'shift_completed') {
      return res.status(400).json({
        error: 'Reviews can only be submitted after the shift is completed.',
      });
    }
    if (appJobId !== jobId) {
      return res.status(400).json({ error: 'Job ID does not match the shift application.' });
    }
    if (
      (reviewerRole === 'worker' &&
        (appWorkerUid !== authUser.uid || appEmployerUid !== revieweeUid)) ||
      (reviewerRole === 'employer' &&
        (appEmployerUid !== authUser.uid || appWorkerUid !== revieweeUid))
    ) {
      return res.status(403).json({
        error: 'You are not authorized to review this shift participant.',
      });
    }

    const storageChecks = await Promise.all(
      imageCheck.sanitized.map((img) => verifyUploadedStorageObjectIsRealImage(img))
    );
    const failedStorageCheck = storageChecks.find((check) => !check.ok);
    if (failedStorageCheck) {
      return res.status(failedStorageCheck.status || 400).json({
        error: failedStorageCheck.reason || 'Proof image could not be verified in Firebase Storage.',
      });
    }

    return res.json({
      valid: true,
      reviewId: `${applicationId}_${authUser.uid}`,
      verificationStatus: 'pending' satisfies ReviewVerificationStatus,
      proofCount: imageCheck.sanitized.length,
    });
  }

  public async handleAdminReviewDecision(
    req: AuthenticatedRequest,
    res: Response
  ): Promise<Response> {
    const authUser = req.authUser;
    const authHeader = req.headers.authorization || '';
    if (!authUser || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const reviewId = typeof req.params.reviewId === 'string' ? req.params.reviewId.trim() : '';
    if (!VALID_ID_RE.test(reviewId)) {
      return res.status(400).json({ error: 'Invalid reviewId.' });
    }

    const isRootAdmin =
      authUser.email_verified === true && authUser.email === ADMIN_EMAIL;

    let isAdmin = isRootAdmin;
    if (!isAdmin) {
      const adminDoc = await fetchFirestoreDocWithUserToken('admins', authUser.uid, authHeader);
      isAdmin = adminDoc.ok;
    }

    if (!isAdmin) {
      return res.status(403).json({
        error: 'Admin verification privileges required to approve or reject proof reviews.',
      });
    }

    const body = (req.body ?? {}) as {
      decision?: unknown;
      rejectionReason?: unknown;
    };

    const decision = body.decision;
    if (decision !== 'approved' && decision !== 'rejected') {
      return res.status(400).json({ error: 'Decision must be approved or rejected.' });
    }

    const rejectionReason =
      typeof body.rejectionReason === 'string' ? body.rejectionReason.trim().slice(0, 500) : '';

    if (decision === 'rejected' && rejectionReason.length < 3) {
      return res.status(400).json({
        error: 'A clear rejection reason (at least 3 characters) is required when rejecting proof.',
      });
    }

    return res.json({
      reviewId,
      verificationStatus: decision,
      moderatedBy: authUser.uid,
      moderatedAt: new Date().toISOString(),
      ...(decision === 'rejected' ? { rejectionReason } : {}),
    });
  }
}

export const reviewController = new ReviewController();
