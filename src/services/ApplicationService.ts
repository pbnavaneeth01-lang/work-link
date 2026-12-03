/**
 * @file ApplicationService.ts
 * @description Stateless domain service that validates worker eligibility and builds
 * deterministic WorkerApplication payloads when a worker applies to an open job shift.
 */

import { BaseService } from './BaseService';
import type { JobListing, UserAccount, WorkerApplication, WorkerProfile } from '../types';
import { securityGuard } from './SecurityService';
import { computeEstimatedPayout } from '../lib/geoUtils';

export class ApplicationService extends BaseService {
  constructor() {
    super('ApplicationService');
  }

  /**
   * Validates that the active user is an authenticated worker and constructs a normalized
   * application with deterministic ID `${job.id}_${user.uid}`.
   */
  public prepareApplication(
    job: JobListing,
    user: UserAccount | null,
    profile: WorkerProfile
  ): WorkerApplication {
    if (!user?.uid) {
      throw new Error('Sign in required: Please sign in as a worker to apply for shifts.');
    }
    if (user.role !== 'worker' || !securityGuard.canPerformAction('worker')) {
      throw new Error('Security Violation: Only worker accounts can apply for worker shifts.');
    }

    const employerId = job.employerId || job.employer?.id;
    if (!employerId) {
      throw new Error('Invalid job listing: missing employer identifier.');
    }
    if (employerId === user.uid) {
      throw new Error('You cannot apply to a shift posted by your own account.');
    }

    const appId = `${job.id}_${user.uid}`;
    const estimatedEarnings = computeEstimatedPayout(job.payRateInr, job.payType, job.duration);

    const application: WorkerApplication = {
      id: appId,
      jobId: job.id,
      employerId,
      workerUid: user.uid,
      jobTitle: job.title,
      employerName: job.employer.companyName || job.employer.name,
      workerName: securityGuard.sanitizeInput(user.name || profile.name || 'WorkLink Worker'),
      workerPhone: securityGuard.sanitizeInput(user.phone || profile.phone || ''),
      workerSkills: user.skills && user.skills.length > 0 ? user.skills : profile.skills || [],
      appliedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'pending',
      amountEarnedInr: estimatedEarnings,
      payoutStatus: 'pending',
    };

    this.log(`Prepared application ${appId} for job ${job.id}`);
    return application;
  }
}

/** Shared stateless service instance. */
export const applicationService = new ApplicationService();
