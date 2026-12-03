import { describe, it, expect, beforeEach } from 'vitest';
import { jobService, type NewJobInput } from '../src/services/JobService';
import { applicationService } from '../src/services/ApplicationService';
import { securityGuard } from '../src/services/SecurityService';
import { buildNotificationRecord } from '../src/services/NotificationService';
import { buildSavedShiftSnapshots } from '../src/lib/offlineShiftCache';
import type { JobListing, UserAccount, WorkerProfile } from '../src/types';

const employerUser: UserAccount = {
  uid: 'emp_uid_100',
  name: 'Vikram Logistics',
  phone: '+919800011122',
  email: 'vikram@example.com',
  role: 'employer',
  aadhaarVerified: false,
  upiId: 'vikram@okaxis',
  locationCity: 'Mumbai',
  rating: 0,
  completedJobsCount: 0,
  totalEarningsInr: 0,
  avatar: '',
  skills: ['Metro Hub Logistics'],
};

const workerUser: UserAccount = {
  uid: 'worker_uid_200',
  name: 'Ramesh Patil',
  phone: '+919800099988',
  email: '',
  role: 'worker',
  aadhaarVerified: false,
  upiId: 'ramesh@ybl',
  locationCity: 'Mumbai',
  rating: 0,
  completedJobsCount: 0,
  totalEarningsInr: 0,
  avatar: '',
  skills: ['Warehouse Packing'],
};

const workerProfile: WorkerProfile = {
  name: workerUser.name,
  phone: workerUser.phone,
  upiId: workerUser.upiId,
  city: workerUser.locationCity,
  aadhaarVerified: false,
  skills: workerUser.skills || [],
  bio: '',
  badgeCount: 0,
  completedJobsCount: 0,
  rating: 0,
};

const validJobInput: NewJobInput = {
  title: 'Night Warehouse Sorting Crew',
  category: 'Warehouse',
  description: 'Load and sort cartons in Bhiwandi hub.',
  address: 'Gate 4, Logistics Park',
  neighborhood: 'Bhiwandi',
  city: 'Mumbai',
  coordinates: { x: 50, y: 50, lat: 19.28, lng: 73.05 },
  payRateInr: 950,
  payType: 'daily',
  payoutSchedule: 'Instant UPI (GPay/PhonePe)',
  spotsTotal: 5,
  startTime: 'Tonight, 9:00 PM',
  duration: '8 Hours',
  requiredGear: ['Safety Shoes'],
};

describe('Worker & Employer Core Workflows + Offline Cache', () => {
  beforeEach(() => {
    securityGuard.setCurrentUser(null);
  });

  it('enforces employer role, sanitization, and ownership checks for job creation and CRUD updates', () => {
    securityGuard.setCurrentUser(workerUser);
    expect(() => jobService.prepareJob(validJobInput, workerUser)).toThrow(/Only employer accounts/i);

    securityGuard.setCurrentUser(employerUser);
    const created: JobListing = jobService.prepareJob(validJobInput, employerUser);
    expect(created.employerId).toBe(employerUser.uid);
    expect(created.spotsFilled).toBe(0);
    expect(created.status).toBe('open');

    const populatedJob: JobListing = { ...created, spotsFilled: 3 };
    expect(() =>
      jobService.prepareJobUpdate(populatedJob, { spotsTotal: 2 }, employerUser)
    ).toThrow(/cannot be lower than already filled spots/i);

    const otherEmployer: UserAccount = { ...employerUser, uid: 'emp_other' };
    securityGuard.setCurrentUser(otherEmployer);
    expect(() =>
      jobService.prepareJobUpdate(populatedJob, { title: 'Hijacked Title' }, otherEmployer)
    ).toThrow(/only edit jobs created by your own account/i);

    securityGuard.setCurrentUser(employerUser);
    const patch = jobService.prepareJobUpdate(
      populatedJob,
      { title: 'Updated Warehouse Shift', spotsTotal: 6, status: 'in_progress' },
      employerUser
    );
    expect(patch.title).toBe('Updated Warehouse Shift');
    expect(patch.spotsTotal).toBe(6);
    expect(patch.status).toBe('in_progress');
  });

  it('prevents self-application and creates deterministic application IDs for workers', () => {
    securityGuard.setCurrentUser(employerUser);
    const job = jobService.prepareJob(validJobInput, employerUser);

    const selfOwnedWorker = { ...workerUser, uid: employerUser.uid };
    securityGuard.setCurrentUser(selfOwnedWorker);
    expect(() =>
      applicationService.prepareApplication(job, selfOwnedWorker, workerProfile)
    ).toThrow(/posted by your own account/i);

    securityGuard.setCurrentUser(workerUser);
    const app = applicationService.prepareApplication(job, workerUser, workerProfile);
    expect(app.id).toBe(`${job.id}_${workerUser.uid}`);
    expect(app.status).toBe('pending');
    expect(app.employerId).toBe(employerUser.uid);
  });

  it('builds sanitized unread notifications and offline shift snapshots for PWA viewing', () => {
    const notif = buildNotificationRecord({
      recipientUid: workerUser.uid,
      senderUid: employerUser.uid,
      type: 'application_update',
      title: 'Shift Approved <script>alert(1)</script>',
      body: 'Arrive 15 mins early.',
      relatedId: 'app_1',
    });
    expect(notif.read).toBe(false);
    expect(notif.title).not.toContain('<script>');

    securityGuard.setCurrentUser(employerUser);
    const job = jobService.prepareJob(validJobInput, employerUser);
    securityGuard.setCurrentUser(workerUser);
    const app = applicationService.prepareApplication(job, workerUser, workerProfile);

    const snapshots = buildSavedShiftSnapshots([job], [app], [job.id]);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].jobId).toBe(job.id);
    expect(snapshots[0].isPinned).toBe(true);
    expect(snapshots[0].address).toBe('Gate 4, Logistics Park');
  });
});
