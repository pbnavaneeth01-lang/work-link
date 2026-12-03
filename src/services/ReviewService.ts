/**
 * @file ReviewService.ts
 * @description Domain service orchestrating mandatory proof-image review submissions,
 * server validation, admin verification moderation, and honest rating aggregations.
 */

import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, getAuthIdToken } from '../lib/firebase';
import {
  type ProofImageMeta,
  type ProofReview,
  type ReviewVerificationStatus,
  type UserAccount,
  type WorkerApplication,
} from '../types';
import { securityGuard } from './SecurityService';
import { cleanupProofImages } from './StorageUploadService';

export interface SubmitProofReviewInput {
  application: WorkerApplication;
  reviewer: UserAccount;
  rating: number;
  comment: string;
  proofImages: ProofImageMeta[];
}

export interface ReviewModerationInput {
  review: ProofReview;
  adminUid: string;
  decision: 'approved' | 'rejected';
  rejectionReason?: string;
}

export function validateReviewSubmissionInput(input: SubmitProofReviewInput): void {
  const { application, reviewer, rating, comment, proofImages } = input;
  if (!reviewer.uid) {
    throw new Error('Authentication required to submit a review.');
  }
  if (application.status !== 'shift_completed') {
    throw new Error('Reviews can only be submitted after the shift is completed.');
  }

  const isWorker = reviewer.uid === application.workerUid;
  const isEmployer = reviewer.uid === application.employerId;
  if (!isWorker && !isEmployer) {
    throw new Error('You can only review shifts that you participated in.');
  }

  const cleanRating = Math.trunc(Number(rating));
  if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5) {
    throw new Error('Please choose a rating between 1 and 5 stars.');
  }

  const cleanComment = securityGuard.sanitizeInput(comment).trim();
  if (cleanComment.length < 3 || cleanComment.length > 1000) {
    throw new Error('Please write a clear review comment (at least 3 characters).');
  }

  if (!Array.isArray(proofImages) || proofImages.length < 1 || proofImages.length > 5) {
    throw new Error('At least 1 uploaded proof image (and up to 5) is mandatory.');
  }

  for (const img of proofImages) {
    if (
      !img.url ||
      (!img.url.startsWith('https://firebasestorage.googleapis.com/') &&
        !img.url.startsWith('https://storage.googleapis.com/'))
    ) {
      throw new Error('Every proof image must be a real uploaded Firebase Storage URL.');
    }
    if (!img.storagePath.startsWith(`reviews/${reviewer.uid}/${application.id}/`)) {
      throw new Error('Proof image storage path does not match your account and shift.');
    }
  }
}

export function buildProofReviewDocument(input: SubmitProofReviewInput): ProofReview {
  validateReviewSubmissionInput(input);
  const { application, reviewer, rating, comment, proofImages } = input;

  const isWorker = reviewer.uid === application.workerUid;
  const reviewerRole: 'worker' | 'employer' = isWorker ? 'worker' : 'employer';
  const revieweeUid = isWorker ? application.employerId : application.workerUid;
  const revieweeName = isWorker ? application.employerName : application.workerName;
  const nowIso = new Date().toISOString();
  const reviewId = `${application.id}_${reviewer.uid}`;

  return {
    id: reviewId,
    applicationId: application.id,
    jobId: application.jobId,
    jobTitle: securityGuard.sanitizeInput(application.jobTitle).trim().slice(0, 200) || 'Work Shift',
    reviewerUid: reviewer.uid,
    reviewerName: securityGuard.sanitizeInput(reviewer.name).trim().slice(0, 100) || 'WorkLink User',
    reviewerRole,
    revieweeUid,
    revieweeName: securityGuard.sanitizeInput(revieweeName).trim().slice(0, 120) || 'Participant',
    rating: Math.trunc(Number(rating)),
    comment: securityGuard.sanitizeInput(comment).trim().slice(0, 1000),
    proofImages: proofImages.slice(0, 5),
    verificationStatus: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function submitProofReviewToCloud(
  input: SubmitProofReviewInput
): Promise<ProofReview> {
  const review = buildProofReviewDocument(input);

  const idToken = await getAuthIdToken();
  if (!idToken) {
    throw new Error('Firebase authentication session expired. Please sign in again.');
  }

  const validateRes = await fetch('/api/reviews/validate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      applicationId: review.applicationId,
      jobId: review.jobId,
      reviewerRole: review.reviewerRole,
      revieweeUid: review.revieweeUid,
      rating: review.rating,
      comment: review.comment,
      proofImages: review.proofImages,
    }),
  });

  if (!validateRes.ok) {
    const errPayload = (await validateRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || 'Server rejected review validation.');
  }

  try {
    await setDoc(doc(db, 'reviews', review.id), review);
    return review;
  } catch (err) {
    await cleanupProofImages(review.proofImages);
    throw err instanceof Error
      ? err
      : new Error('Unable to save proof review to Firestore.');
  }
}

export async function moderateProofReviewInCloud(
  input: ReviewModerationInput
): Promise<{
  verificationStatus: ReviewVerificationStatus;
  moderatedBy: string;
  moderatedAt: string;
  rejectionReason?: string;
}> {
  const { review, decision, rejectionReason } = input;
  const cleanReason = securityGuard.sanitizeInput(rejectionReason || '').trim().slice(0, 500);
  if (decision === 'rejected' && cleanReason.length < 3) {
    throw new Error('Please provide a clear rejection reason (at least 3 characters).');
  }

  const idToken = await getAuthIdToken();
  if (!idToken) {
    throw new Error('Admin Firebase session required.');
  }

  const res = await fetch(`/api/admin/reviews/${encodeURIComponent(review.id)}/decision`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      decision,
      rejectionReason: decision === 'rejected' ? cleanReason : undefined,
    }),
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || 'Admin moderation check failed.');
  }

  const stamp = (await res.json()) as {
    verificationStatus: 'approved' | 'rejected';
    moderatedBy: string;
    moderatedAt: string;
    rejectionReason?: string;
  };

  const patch: Record<string, unknown> = {
    verificationStatus: stamp.verificationStatus,
    moderatedBy: stamp.moderatedBy,
    moderatedAt: stamp.moderatedAt,
    updatedAt: stamp.moderatedAt,
  };
  if (stamp.verificationStatus === 'rejected') {
    patch.rejectionReason = stamp.rejectionReason || cleanReason;
  }

  await updateDoc(doc(db, 'reviews', review.id), patch);
  return stamp;
}

/** Computes aggregate star rating and count strictly from ADMIN-APPROVED proof reviews. */
export function computeApprovedRatingStats(
  reviews: ProofReview[],
  targetUid: string
): { average: number; count: number } {
  const approved = reviews.filter(
    (r) => r.revieweeUid === targetUid && r.verificationStatus === 'approved'
  );
  if (approved.length === 0) {
    return { average: 0, count: 0 };
  }
  const sum = approved.reduce((acc, r) => acc + r.rating, 0);
  return {
    average: Number((sum / approved.length).toFixed(2)),
    count: approved.length,
  };
}
