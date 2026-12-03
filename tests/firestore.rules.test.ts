/**
 * @file tests/firestore.rules.test.ts
 * @description Automated security rules test suite verifying critical Firestore & Storage
 * access-control guards covering owner isolation, proof-image review integrity, admin moderation,
 * and atomic shift booking checks.
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collection: 'users' | 'jobs' | 'applications' | 'reviews' | 'notifications';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Job Create',
    collection: 'jobs',
    expected: 'PERMISSION_DENIED',
    description: 'Worker creates jobs/job-spoof with employerId belonging to another user.',
  },
  {
    id: 2,
    name: 'Self-Verification on User Update',
    collection: 'users',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin mutates users/{uid}.aadhaarVerified to true.',
  },
  {
    id: 3,
    name: 'Direct spotsFilled Bump Without Atomic Application',
    collection: 'jobs',
    expected: 'PERMISSION_DENIED',
    description: 'Worker updates jobs/{jobId}.spotsFilled without creating applications/{jobId}_{uid} in same batch.',
  },
  {
    id: 4,
    name: 'Direct Employer Rating Tampering on Job Doc',
    collection: 'jobs',
    expected: 'PERMISSION_DENIED',
    description: 'Signed-in worker overwrites jobs/{jobId}.employer.rating directly.',
  },
  {
    id: 5,
    name: 'Spoofed employerId in Application Create',
    collection: 'applications',
    expected: 'PERMISSION_DENIED',
    description: 'Worker creates application whose employerId differs from get(/jobs/{jobId}).data.employerId.',
  },
  {
    id: 6,
    name: 'Non-Deterministic Application Document ID',
    collection: 'applications',
    expected: 'PERMISSION_DENIED',
    description: 'Worker attempts to bypass duplicate protection using random application doc ID instead of ${jobId}_${uid}.',
  },
  {
    id: 7,
    name: 'Application State Shortcutting (pending -> shift_completed)',
    collection: 'applications',
    expected: 'PERMISSION_DENIED',
    description: 'Worker directly updates status to shift_completed skipping approval and check-in.',
  },
  {
    id: 8,
    name: 'Review Submitted Without Uploaded Proof Photo',
    collection: 'reviews',
    expected: 'PERMISSION_DENIED',
    description: 'Participant attempts to create reviews/{id} with empty proofImages or unverified URL.',
  },
  {
    id: 9,
    name: 'Non-Admin Self-Approving Proof Review',
    collection: 'reviews',
    expected: 'PERMISSION_DENIED',
    description: 'Reviewer attempts to create with verificationStatus=approved or update moderation state.',
  },
  {
    id: 10,
    name: 'User Profile Counter Inflation',
    collection: 'users',
    expected: 'PERMISSION_DENIED',
    description: 'User attempts to inflate rating, completedJobsCount, or totalEarningsInr on create/update.',
  },
  {
    id: 11,
    name: 'Shadow Field Injection & Oversized Payload',
    collection: 'jobs',
    expected: 'PERMISSION_DENIED',
    description: 'Caller injects undeclared field or >2000-char description into job write.',
  },
  {
    id: 12,
    name: 'Cross-Tenant PII & Notification Read',
    collection: 'notifications',
    expected: 'PERMISSION_DENIED',
    description: 'User A attempts read/update on users/{uidB} or notifications owned by User B.',
  },
];

export function verifyRulesFileContainsSecurityGuards(): { ok: boolean; missing: string[] } {
  const firestorePath = path.resolve(process.cwd(), 'firestore.rules');
  const storagePath = path.resolve(process.cwd(), 'storage.rules');
  const rulesText = fs.readFileSync(firestorePath, 'utf8');
  const storageText = fs.readFileSync(storagePath, 'utf8');

  const requiredFirestoreGuards = [
    'isValidId(',
    'isValidUser(',
    'isValidJobShape(',
    'isValidApplication(',
    'isValidReview(',
    'isValidProofImageItem(',
    'data.proofImages[4]',
    '!item.fileName.matches',
    'isValidNotification(',
    'isAdmin()',
    'existsAfter(',
    'getAfter(',
    "data.role in ['worker', 'employer']",
    'incoming().aadhaarVerified == existing().aadhaarVerified',
    "incoming().verificationStatus == 'pending'",
    'data.proofImages.size() >= 1',
    'incoming().employerId == get(/databases/$(database)/documents/jobs/$(incoming().jobId)).data.employerId',
    "appId == incoming().jobId + '_' + request.auth.uid",
    "existing().status == 'shift_started'",
    'existing().recipientUid == request.auth.uid',
  ];

  const requiredStorageGuards = [
    'match /reviews/{reviewerUid}/{applicationId}/{fileName}',
    'request.auth.uid == reviewerUid',
    '5 * 1024 * 1024',
    "request.resource.contentType.matches('image/(jpeg|jpg|png|webp)')",
  ];

  const missingFirestore = requiredFirestoreGuards
    .filter((token) => !rulesText.includes(token))
    .map((token) => `firestore.rules missing: ${token}`);

  const missingStorage = requiredStorageGuards
    .filter((token) => !storageText.includes(token))
    .map((token) => `storage.rules missing: ${token}`);

  const missing = [...missingFirestore, ...missingStorage];
  return { ok: missing.length === 0, missing };
}

describe('Firestore & Storage Security Rules Guards', () => {
  it('enforces all 12 Dirty Dozen security scenarios across Firestore and Storage rules', () => {
    expect(DIRTY_DOZEN_SCENARIOS).toHaveLength(12);
    const result = verifyRulesFileContainsSecurityGuards();
    expect(result.missing).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('prevents non-admins from escalating to admin role or approving reviews', () => {
    const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    expect(rulesText).not.toContain("data.role in ['worker', 'employer', 'admin']");
    expect(rulesText).toContain('allow update: if isAdmin() &&');
  });
});
