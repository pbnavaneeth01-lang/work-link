import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProofReviewModal } from '../src/components/Reviews/ProofReviewModal';
import { LanguageProvider } from '../src/context/LanguageContext';
import {
  validateProofImageFile,
  verifyRealProofImageFile,
} from '../src/services/StorageUploadService';
import {
  buildProofReviewDocument,
  computeApprovedRatingStats,
} from '../src/services/ReviewService';
import type { ProofReview, UserAccount, WorkerApplication } from '../src/types';

const mockUseWorkLink = vi.fn();

vi.mock('../src/context/WorkLinkContext', () => ({
  useWorkLink: () => mockUseWorkLink(),
}));

const sampleUser: UserAccount = {
  uid: 'worker_uid_1',
  name: 'Amit Sharma',
  phone: '+919876543210',
  email: '',
  role: 'worker',
  aadhaarVerified: false,
  upiId: 'amit@okicici',
  locationCity: 'Mumbai',
  rating: 0,
  completedJobsCount: 1,
  totalEarningsInr: 850,
  avatar: '',
};

const completedApp: WorkerApplication = {
  id: 'job_1_worker_uid_1',
  jobId: 'job_1',
  employerId: 'emp_uid_1',
  workerUid: 'worker_uid_1',
  jobTitle: 'Warehouse Packing Shift',
  employerName: 'Metro Logistics',
  workerName: 'Amit Sharma',
  workerPhone: '+919876543210',
  workerSkills: ['Packing'],
  appliedAt: '2026-05-01 09:00',
  status: 'shift_completed',
  amountEarnedInr: 850,
};

const validStoragePhoto = {
  url: 'https://firebasestorage.googleapis.com/v0/b/worklink.appspot.com/o/reviews%2Fworker_uid_1%2Fproof.jpg?alt=media',
  storagePath: 'reviews/worker_uid_1/job_1_worker_uid_1/12345_proof.jpg',
  fileName: 'proof.jpg',
  contentType: 'image/jpeg',
  sizeBytes: 120_000,
};

describe('Mandatory Proof-Image Review System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates allowed image MIME types and <= 5 MB file limit', () => {
    const gifFile = new File(['abc'], 'anim.gif', { type: 'image/gif' });
    expect(validateProofImageFile(gifFile)).toMatch(/unsupported format/i);

    const emptyFile = new File([], 'empty.png', { type: 'image/png' });
    expect(validateProofImageFile(emptyFile)).toMatch(/empty/i);

    const oversizedFile = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversizedFile, 'size', { value: 6 * 1024 * 1024 });
    expect(validateProofImageFile(oversizedFile)).toMatch(/Maximum allowed size/i);

    const validWebp = new File(['webp-bytes'], 'site_proof.webp', { type: 'image/webp' });
    expect(validateProofImageFile(validWebp)).toBeNull();
  });

  it('enforces real JPEG/PNG/WEBP magic-byte signatures and rejects spoofed or SVG files', async () => {
    const spoofedTextAsJpg = new File(['hello world not an image'], 'fake.jpg', {
      type: 'image/jpeg',
    });
    const fakeRes = await verifyRealProofImageFile(spoofedTextAsJpg);
    expect(fakeRes.error).toMatch(/invalid image signature/i);

    const svgFile = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'badge.svg', {
      type: 'image/svg+xml',
    });
    const svgRes = await verifyRealProofImageFile(svgFile);
    expect(svgRes.error).toMatch(/SVG vector file/i);

    const validJpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
    const realJpeg = new File([validJpegBytes], 'worksite.jpg', { type: 'image/jpeg' });
    const realRes = await verifyRealProofImageFile(realJpeg);
    expect(realRes.error).toBeNull();
    expect(realRes.detectedContentType).toBe('image/jpeg');

    const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const realPng = new File([validPngBytes], 'receipt.png', { type: 'image/png' });
    const pngRes = await verifyRealProofImageFile(realPng);
    expect(pngRes.error).toBeNull();
    expect(pngRes.detectedContentType).toBe('image/png');
  });

  it('blocks review creation without a completed shift, real proof image, or valid Storage path', () => {
    expect(() =>
      buildProofReviewDocument({
        application: { ...completedApp, status: 'approved' },
        reviewer: sampleUser,
        rating: 5,
        comment: 'Great shift!',
        proofImages: [validStoragePhoto],
      })
    ).toThrow(/after the shift is completed/i);

    expect(() =>
      buildProofReviewDocument({
        application: completedApp,
        reviewer: sampleUser,
        rating: 5,
        comment: 'Great shift!',
        proofImages: [],
      })
    ).toThrow(/At least 1 uploaded proof image/i);

    expect(() =>
      buildProofReviewDocument({
        application: completedApp,
        reviewer: sampleUser,
        rating: 5,
        comment: 'Great shift!',
        proofImages: [{ ...validStoragePhoto, url: 'https://example.com/fake.jpg' }],
      })
    ).toThrow(/real uploaded Firebase Storage URL/i);

    const built = buildProofReviewDocument({
      application: completedApp,
      reviewer: sampleUser,
      rating: 4,
      comment: 'Timely wage release on UPI.',
      proofImages: [validStoragePhoto],
    });
    expect(built.verificationStatus).toBe('pending');
    expect(built.id).toBe('job_1_worker_uid_1_worker_uid_1');
    expect(built.proofImages).toHaveLength(1);
  });

  it('calculates public rating strictly from admin-approved proof reviews', () => {
    const base: Omit<ProofReview, 'id' | 'rating' | 'verificationStatus'> = {
      applicationId: 'job_1_worker_uid_1',
      jobId: 'job_1',
      jobTitle: 'Packing',
      reviewerUid: 'worker_uid_1',
      reviewerName: 'Amit',
      reviewerRole: 'worker',
      revieweeUid: 'emp_uid_1',
      revieweeName: 'Metro Logistics',
      comment: 'Verified shift',
      proofImages: [validStoragePhoto],
      createdAt: '2026-05-01T12:00:00.000Z',
      updatedAt: '2026-05-01T12:00:00.000Z',
    };

    const stats = computeApprovedRatingStats(
      [
        { ...base, id: 'r1', rating: 5, verificationStatus: 'pending' },
        { ...base, id: 'r2', rating: 1, verificationStatus: 'rejected' },
        { ...base, id: 'r3', rating: 4, verificationStatus: 'approved' },
        { ...base, id: 'r4', rating: 5, verificationStatus: 'approved' },
      ],
      'emp_uid_1'
    );

    expect(stats.count).toBe(2);
    expect(stats.average).toBe(4.5);
  });

  it('keeps Submit Proof Review disabled in ProofReviewModal until a real proof photo is attached', async () => {
    const user = userEvent.setup();
    const submitProofReview = vi.fn();
    mockUseWorkLink.mockReturnValue({
      currentUser: sampleUser,
      isDemoMode: false,
      submitProofReview,
    });

    render(
      <LanguageProvider>
        <ProofReviewModal isOpen application={completedApp} onClose={vi.fn()} />
      </LanguageProvider>
    );

    await user.type(
      screen.getByPlaceholderText(/Describe site safety/i),
      'Paid promptly via UPI after 8 hours.'
    );

    const submitBtn = screen.getByRole('button', { name: /Submit Proof Review/i });
    expect(submitBtn).toBeDisabled();
    expect(submitProofReview).not.toHaveBeenCalled();
  });
});
