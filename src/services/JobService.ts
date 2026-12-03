/**
 * @file JobService.ts
 * @description Stateless domain service responsible for validating, sanitizing,
 * and constructing new JobListing records for employers.
 */

import { BaseService } from './BaseService';
import type { JobListing, UserAccount } from '../types';
import { securityGuard } from './SecurityService';
import { getDefaultCityCoords } from '../lib/geoUtils';

/** Input payload required from the employer form when creating a new job. */
export type NewJobInput = Omit<
  JobListing,
  'id' | 'employerId' | 'createdAt' | 'spotsFilled' | 'status' | 'employer' | 'distanceKm'
>;

export class JobService extends BaseService {
  constructor() {
    super('JobService');
  }

  /**
   * Validates employer permissions, rule limits, and text fields,
   * and returns a normalized JobListing containing top-level `employerId` and `createdAt`.
   */
  public prepareJob(jobData: NewJobInput, currentUser: UserAccount | null): JobListing {
    if (!currentUser?.uid) {
      throw new Error('Authentication Required: Please sign in as an employer to post a job.');
    }
    if (currentUser.role !== 'employer' || !securityGuard.canPerformAction('employer')) {
      throw new Error('Security Violation: Only employer accounts can post job opportunities.');
    }

    const cleanTitle = securityGuard.sanitizeInput(jobData.title).trim();
    const cleanDescription = securityGuard.sanitizeInput(jobData.description).trim();
    const cleanAddress = securityGuard.sanitizeInput(jobData.address).trim();
    const cleanNeighborhood = securityGuard.sanitizeInput(jobData.neighborhood).trim();
    const cleanCity = securityGuard.sanitizeInput(jobData.city || 'Mumbai').trim() || 'Mumbai';
    const cleanGear = (jobData.requiredGear || [])
      .map((item) => securityGuard.sanitizeInput(item).trim())
      .filter((item) => item.length > 0)
      .slice(0, 20);

    if (cleanTitle.length < 5 || cleanTitle.length > 150) {
      throw new Error('Job title must be between 5 and 150 characters.');
    }
    if (cleanDescription.length < 1 || cleanDescription.length > 2000) {
      throw new Error('Job description must be between 1 and 2000 characters.');
    }

    const payRateInr = Number(jobData.payRateInr);
    if (!Number.isFinite(payRateInr) || payRateInr < 0 || payRateInr > 100000) {
      throw new Error('Pay rate must be between ₹0 and ₹1,00,000.');
    }

    const spotsTotal = Math.trunc(Number(jobData.spotsTotal));
    if (!Number.isInteger(spotsTotal) || spotsTotal < 1 || spotsTotal > 500) {
      throw new Error('Worker spots must be a whole number between 1 and 500.');
    }

    const cityFallback = getDefaultCityCoords(cleanCity);
    const lat =
      typeof jobData.coordinates?.lat === 'number' && Number.isFinite(jobData.coordinates.lat)
        ? jobData.coordinates.lat
        : cityFallback.lat;
    const lng =
      typeof jobData.coordinates?.lng === 'number' && Number.isFinite(jobData.coordinates.lng)
        ? jobData.coordinates.lng
        : cityFallback.lng;

    const jobId = this.generateId('job');
    const createdAt = new Date().toISOString();

    const sanitizedJob: JobListing = {
      id: jobId,
      employerId: currentUser.uid,
      title: cleanTitle,
      category: jobData.category,
      description: cleanDescription,
      address: cleanAddress || `${cleanNeighborhood || 'Local Area'}, ${cleanCity}`,
      neighborhood: cleanNeighborhood || cleanCity,
      city: cleanCity,
      coordinates: {
        x: typeof jobData.coordinates?.x === 'number' ? jobData.coordinates.x : 50,
        y: typeof jobData.coordinates?.y === 'number' ? jobData.coordinates.y : 50,
        lat,
        lng,
      },
      payRateInr,
      payType: jobData.payType,
      payoutSchedule: jobData.payoutSchedule,
      spotsTotal,
      spotsFilled: 0,
      startTime: securityGuard.sanitizeInput(jobData.startTime).trim() || 'Tomorrow, 8:00 AM',
      duration: securityGuard.sanitizeInput(jobData.duration).trim() || '8 Hours',
      requiredGear: cleanGear,
      status: 'open',
      createdAt,
      employer: {
        id: currentUser.uid,
        name: currentUser.name,
        companyName:
          currentUser.skills?.[0] && currentUser.role === 'employer'
            ? currentUser.skills[0]
            : `${currentUser.name}`,
        rating: typeof currentUser.rating === 'number' ? currentUser.rating : 0,
        reviewCount: 0,
        verifiedStatus: Boolean(currentUser.aadhaarVerified),
        badgeText: currentUser.aadhaarVerified ? 'Verified Partner' : 'Registered Employer',
        avatar: currentUser.avatar || '',
        locationCity: cleanCity,
      },
    };

    this.log(`Prepared job listing "${sanitizedJob.title}" (${jobId})`);
    return sanitizedJob;
  }

  /**
   * Validates employer ownership and prepares a clean partial update object for an existing job
   * matching Firestore rules (`spotsTotal >= spotsFilled`, immutable `employerId` & `spotsFilled`).
   */
  public prepareJobUpdate(
    existingJob: JobListing,
    updates: Partial<NewJobInput> & { status?: JobListing['status'] },
    currentUser: UserAccount | null
  ): Partial<JobListing> {
    if (!currentUser?.uid) {
      throw new Error('Authentication Required: Please sign in as an employer.');
    }
    if (existingJob.employerId !== currentUser.uid) {
      throw new Error('Security Violation: You can only edit jobs created by your own account.');
    }

    const cleanTitle = securityGuard
      .sanitizeInput(updates.title ?? existingJob.title)
      .trim();
    const cleanDescription = securityGuard
      .sanitizeInput(updates.description ?? existingJob.description)
      .trim();
    const cleanAddress = securityGuard
      .sanitizeInput(updates.address ?? existingJob.address)
      .trim();
    const cleanNeighborhood = securityGuard
      .sanitizeInput(updates.neighborhood ?? existingJob.neighborhood)
      .trim();
    const cleanCity =
      securityGuard.sanitizeInput(updates.city ?? existingJob.city).trim() || 'Mumbai';
    const cleanGear = (updates.requiredGear ?? existingJob.requiredGear ?? [])
      .map((item) => securityGuard.sanitizeInput(item).trim())
      .filter((item) => item.length > 0)
      .slice(0, 20);

    if (cleanTitle.length < 5 || cleanTitle.length > 150) {
      throw new Error('Job title must be between 5 and 150 characters.');
    }
    if (cleanDescription.length < 1 || cleanDescription.length > 2000) {
      throw new Error('Job description must be between 1 and 2000 characters.');
    }

    const payRateInr = Number(updates.payRateInr ?? existingJob.payRateInr);
    if (!Number.isFinite(payRateInr) || payRateInr < 0 || payRateInr > 100000) {
      throw new Error('Pay rate must be between ₹0 and ₹1,00,000.');
    }

    const spotsTotal = Math.trunc(Number(updates.spotsTotal ?? existingJob.spotsTotal));
    if (!Number.isInteger(spotsTotal) || spotsTotal < 1 || spotsTotal > 500) {
      throw new Error('Worker spots must be a whole number between 1 and 500.');
    }
    if (spotsTotal < existingJob.spotsFilled) {
      throw new Error(
        `Worker spots (${spotsTotal}) cannot be lower than already filled spots (${existingJob.spotsFilled}).`
      );
    }

    const cityFallback = getDefaultCityCoords(cleanCity);
    const nextCoords = updates.coordinates ?? existingJob.coordinates;

    return {
      title: cleanTitle,
      category: updates.category ?? existingJob.category,
      description: cleanDescription,
      address: cleanAddress || `${cleanNeighborhood || 'Local Area'}, ${cleanCity}`,
      neighborhood: cleanNeighborhood || cleanCity,
      city: cleanCity,
      coordinates: {
        x: typeof nextCoords?.x === 'number' ? nextCoords.x : 50,
        y: typeof nextCoords?.y === 'number' ? nextCoords.y : 50,
        lat:
          typeof nextCoords?.lat === 'number' && Number.isFinite(nextCoords.lat)
            ? nextCoords.lat
            : cityFallback.lat,
        lng:
          typeof nextCoords?.lng === 'number' && Number.isFinite(nextCoords.lng)
            ? nextCoords.lng
            : cityFallback.lng,
      },
      payRateInr,
      payType: updates.payType ?? existingJob.payType,
      payoutSchedule: updates.payoutSchedule ?? existingJob.payoutSchedule,
      spotsTotal,
      startTime:
        securityGuard.sanitizeInput(updates.startTime ?? existingJob.startTime).trim() ||
        'Tomorrow, 8:00 AM',
      duration:
        securityGuard.sanitizeInput(updates.duration ?? existingJob.duration).trim() ||
        '8 Hours',
      requiredGear: cleanGear,
      status: updates.status ?? existingJob.status,
    };
  }
}

/** Shared stateless service instance. */
export const jobService = new JobService();
