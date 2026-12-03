import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Response } from 'express';
import {
  ReviewController,
  validateProofImagesPayload,
} from '../src/server/controllers/ReviewController';
import type { AuthenticatedRequest } from '../src/server/middleware/authMiddleware';

function createMockRes() {
  const res: Partial<Response> & { statusCode: number; body: unknown } = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this as Response;
    },
    json(payload: unknown) {
      this.body = payload;
      return this as Response;
    },
  };
  return res as Response & { statusCode: number; body: Record<string, unknown> };
}

const validProofPayload = [
  {
    url: 'https://firebasestorage.googleapis.com/v0/b/bucket/o/reviews%2Fuser_1%2Fapp_1%2Fproof.jpg?alt=media',
    storagePath: 'reviews/user_1/app_1/proof.jpg',
    fileName: 'proof.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 24500,
  },
];

describe('API Route & Proof Review Controller Security', () => {
  const controller = new ReviewController();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects spoofed Storage paths or missing proof images during validation', () => {
    const missing = validateProofImagesPayload([], 'user_1', 'app_1');
    expect(missing.valid).toBe(false);

    const wrongOwnerPath = validateProofImagesPayload(
      [{ ...validProofPayload[0], storagePath: 'reviews/other_user/app_1/proof.jpg' }],
      'user_1',
      'app_1'
    );
    expect(wrongOwnerPath.valid).toBe(false);

    const traversal = validateProofImagesPayload(
      [{ ...validProofPayload[0], storagePath: 'reviews/user_1/app_1/../secret.jpg' }],
      'user_1',
      'app_1'
    );
    expect(traversal.valid).toBe(false);

    const svgRejected = validateProofImagesPayload(
      [
        {
          url: 'https://firebasestorage.googleapis.com/v0/b/bucket/o/reviews%2Fuser_1%2Fapp_1%2Fproof.svg?alt=media',
          storagePath: 'reviews/user_1/app_1/proof.svg',
          fileName: 'proof.svg',
          contentType: 'image/png',
          sizeBytes: 12000,
        },
      ],
      'user_1',
      'app_1'
    );
    expect(svgRejected.valid).toBe(false);
    expect(svgRejected.reason).toMatch(/SVG/i);
  });

  it('verifies uploaded Firebase Storage object exists and contains real raster bytes', async () => {
    const validCompletedAppDoc = {
      ok: true,
      status: 200,
      json: async () => ({
        fields: {
          status: { stringValue: 'shift_completed' },
          jobId: { stringValue: 'job_1' },
          workerUid: { stringValue: 'user_1' },
          employerId: { stringValue: 'emp_2' },
        },
      }),
    } as unknown as globalThis.Response;

    const svgInStorageRes = {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'image/svg+xml' }),
      arrayBuffer: async () => new TextEncoder().encode('<svg></svg>').buffer,
    } as unknown as globalThis.Response;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('firestore.googleapis.com')) {
          return Promise.resolve(validCompletedAppDoc);
        }
        return Promise.resolve(svgInStorageRes);
      })
    );

    const req = {
      headers: { authorization: 'Bearer test-token' },
      authUser: { uid: 'user_1' },
      body: {
        applicationId: 'app_1',
        jobId: 'job_1',
        reviewerRole: 'worker',
        revieweeUid: 'emp_2',
        rating: 5,
        comment: 'Employer paid via UPI.',
        proofImages: validProofPayload,
      },
    } as unknown as AuthenticatedRequest;

    const fakeRes = createMockRes();
    await controller.handleValidateReview(req, fakeRes);
    expect(fakeRes.statusCode).toBe(400);
    expect(String(fakeRes.body.error)).toMatch(/invalid content type/i);

    const realJpegStorageRes = {
      ok: true,
      status: 206,
      headers: new Headers({ 'content-type': 'image/jpeg' }),
      arrayBuffer: async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).buffer,
    } as unknown as globalThis.Response;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('firestore.googleapis.com')) {
          return Promise.resolve(validCompletedAppDoc);
        }
        return Promise.resolve(realJpegStorageRes);
      })
    );

    const validRes = createMockRes();
    await controller.handleValidateReview(req, validRes);
    expect(validRes.statusCode).toBe(200);
    expect(validRes.body.valid).toBe(true);
  });

  it('enforces auth, anti-self-review, integer ratings, and proof checks in handleValidateReview', async () => {
    const unauthReq = { headers: {}, body: {} } as AuthenticatedRequest;
    const unauthRes = createMockRes();
    await controller.handleValidateReview(unauthReq, unauthRes);
    expect(unauthRes.statusCode).toBe(401);

    const selfReq = {
      headers: { authorization: 'Bearer test-token' },
      authUser: { uid: 'user_1' },
      body: {
        applicationId: 'app_1',
        jobId: 'job_1',
        reviewerRole: 'worker',
        revieweeUid: 'user_1',
        rating: 5,
        comment: 'Self-review attempt',
        proofImages: validProofPayload,
      },
    } as unknown as AuthenticatedRequest;
    const selfRes = createMockRes();
    await controller.handleValidateReview(selfReq, selfRes);
    expect(selfRes.statusCode).toBe(400);
    expect(String(selfRes.body.error)).toMatch(/yourself/i);

    const noProofReq = {
      headers: { authorization: 'Bearer test-token' },
      authUser: { uid: 'user_1' },
      body: {
        applicationId: 'app_1',
        jobId: 'job_1',
        reviewerRole: 'worker',
        revieweeUid: 'emp_2',
        rating: 5,
        comment: 'Good employer overall',
        proofImages: [],
      },
    } as unknown as AuthenticatedRequest;
    const noProofRes = createMockRes();
    await controller.handleValidateReview(noProofReq, noProofRes);
    expect(noProofRes.statusCode).toBe(400);
  });

  it('restricts handleAdminReviewDecision to verified admins and requires rejection reason', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 403 } as globalThis.Response)
    );

    const nonAdminReq = {
      headers: { authorization: 'Bearer test-token' },
      params: { reviewId: 'rev_1' },
      authUser: { uid: 'worker_1', email: 'worker@example.com', email_verified: true },
      body: { decision: 'approved' },
    } as unknown as AuthenticatedRequest;
    const nonAdminRes = createMockRes();
    await controller.handleAdminReviewDecision(nonAdminReq, nonAdminRes);
    expect(nonAdminRes.statusCode).toBe(403);

    const adminBadRejectReq = {
      headers: { authorization: 'Bearer test-token' },
      params: { reviewId: 'rev_1' },
      authUser: {
        uid: 'admin_1',
        email: 'synergicsquad237@gmail.com',
        email_verified: true,
      },
      body: { decision: 'rejected', rejectionReason: 'no' },
    } as unknown as AuthenticatedRequest;
    const adminBadRejectRes = createMockRes();
    await controller.handleAdminReviewDecision(adminBadRejectReq, adminBadRejectRes);
    expect(adminBadRejectRes.statusCode).toBe(400);

    const adminApproveReq = {
      headers: { authorization: 'Bearer test-token' },
      params: { reviewId: 'rev_1' },
      authUser: {
        uid: 'admin_1',
        email: 'synergicsquad237@gmail.com',
        email_verified: true,
      },
      body: { decision: 'approved' },
    } as unknown as AuthenticatedRequest;
    const adminApproveRes = createMockRes();
    await controller.handleAdminReviewDecision(adminApproveReq, adminApproveRes);
    expect(adminApproveRes.statusCode).toBe(200);
    expect(adminApproveRes.body.verificationStatus).toBe('approved');
  });

  it('never leaks server-side GEMINI_API_KEY in public runtime config endpoint', () => {
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    const configBlockMatch = serverSrc.match(/app\.get\('\/api\/config\/public'[\s\S]*?\}\);/);
    expect(configBlockMatch).not.toBeNull();
    expect(configBlockMatch?.[0]).not.toContain('GEMINI_API_KEY');
    expect(serverSrc).toContain("X-Content-Type-Options', 'nosniff'");
  });
});
