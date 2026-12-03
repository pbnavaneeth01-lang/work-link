import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider } from '../src/context/LanguageContext';
import { WorkerDashboard } from '../src/components/Worker/WorkerDashboard';
import { WorkerShiftsTracker } from '../src/components/Worker/WorkerShiftsTracker';
import { ApplicantManagerModal } from '../src/components/Employer/ApplicantManagerModal';
import { EmployerDashboard } from '../src/components/Employer/EmployerDashboard';
import type { JobListing, ProofReview, UserAccount, WorkerApplication } from '../src/types';

const mockUseWorkLink = vi.fn();

vi.mock('../src/context/WorkLinkContext', () => ({
  useWorkLink: () => mockUseWorkLink(),
}));

const employerUser: UserAccount = {
  uid: 'emp_uid_1',
  name: 'Sanjay Sharma',
  phone: '+91 98110 54321',
  email: 'sanjay@apexinfra.in',
  role: 'employer',
  aadhaarVerified: true,
  upiId: 'apexinfra@paytm',
  locationCity: 'Mumbai',
  rating: 4.8,
  completedJobsCount: 12,
  totalEarningsInr: 0,
  avatar: '',
};

const workerUser: UserAccount = {
  uid: 'worker_uid_1',
  name: 'Rajesh Kumar',
  phone: '+91 98765 43210',
  email: 'rajesh@worklink.in',
  role: 'worker',
  aadhaarVerified: true,
  upiId: 'rajesh@okicici',
  locationCity: 'Mumbai',
  rating: 4.9,
  completedJobsCount: 5,
  totalEarningsInr: 4250,
  avatar: '',
  skills: ['Construction Helper', 'Masonry'],
};

const sampleJob: JobListing = {
  id: 'job_1',
  employerId: 'emp_uid_1',
  title: 'Construction Site Helper & Material Handler',
  category: 'Construction',
  description: 'Assist mason with cement bags and rebar staging.',
  address: 'Andheri East, Mumbai',
  neighborhood: 'Andheri East',
  city: 'Mumbai',
  coordinates: { x: 40, y: 40, lat: 19.1136, lng: 72.8697 },
  payRateInr: 850,
  payType: 'daily',
  payoutSchedule: 'Instant UPI (GPay/PhonePe)',
  spotsTotal: 4,
  spotsFilled: 1,
  startTime: 'Tomorrow, 8:00 AM',
  duration: '8 Hours',
  requiredGear: ['Hard Hat Provided'],
  employer: {
    id: 'emp_uid_1',
    name: 'Sanjay Sharma',
    companyName: 'Apex Infrastructure Pvt Ltd',
    rating: 4.8,
    reviewCount: 1,
    verifiedStatus: true,
    badgeText: 'Verified Employer',
    avatar: '',
    locationCity: 'Mumbai',
  },
  status: 'open',
  createdAt: '2026-05-01T00:00:00.000Z',
};

const pendingApp: WorkerApplication = {
  id: 'app_pending_1',
  jobId: 'job_1',
  employerId: 'emp_uid_1',
  workerUid: 'worker_uid_1',
  jobTitle: 'Construction Site Helper & Material Handler',
  employerName: 'Apex Infrastructure Pvt Ltd',
  workerName: 'Rajesh Kumar',
  workerPhone: '+91 98765 43210',
  workerSkills: ['Construction Helper', 'Masonry'],
  appliedAt: '2026-05-02 08:30',
  status: 'pending',
  amountEarnedInr: 850,
};

const completedApp: WorkerApplication = {
  id: 'app_completed_1',
  jobId: 'job_1',
  employerId: 'emp_uid_1',
  workerUid: 'worker_uid_1',
  jobTitle: 'Construction Site Helper & Material Handler',
  employerName: 'Apex Infrastructure Pvt Ltd',
  workerName: 'Rajesh Kumar',
  workerPhone: '+91 98765 43210',
  workerSkills: ['Construction Helper'],
  appliedAt: '2026-05-01 09:00',
  status: 'shift_completed',
  amountEarnedInr: 850,
};

const mutualReviews: ProofReview[] = [
  {
    id: 'rev_emp_to_worker',
    applicationId: 'app_completed_1',
    jobId: 'job_1',
    jobTitle: 'Construction Site Helper & Material Handler',
    reviewerUid: 'emp_uid_1',
    reviewerName: 'Apex Infrastructure Pvt Ltd',
    reviewerRole: 'employer',
    revieweeUid: 'worker_uid_1',
    revieweeName: 'Rajesh Kumar',
    rating: 5,
    comment: 'Arrived on time and wore safety gear throughout the shift.',
    proofImages: [
      {
        url: 'https://firebasestorage.googleapis.com/v0/b/worklink.appspot.com/o/reviews%2Femp_uid_1%2Fsite.jpg?alt=media',
        storagePath: 'reviews/emp_uid_1/app_completed_1/site_photo.jpg',
        fileName: 'site_photo.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 145_000,
      },
    ],
    verificationStatus: 'approved',
    createdAt: '2026-05-01T18:00:00.000Z',
    updatedAt: '2026-05-01T18:30:00.000Z',
  },
  {
    id: 'rev_worker_to_emp',
    applicationId: 'app_completed_1',
    jobId: 'job_1',
    jobTitle: 'Construction Site Helper & Material Handler',
    reviewerUid: 'worker_uid_1',
    reviewerName: 'Rajesh Kumar',
    reviewerRole: 'worker',
    revieweeUid: 'emp_uid_1',
    revieweeName: 'Apex Infrastructure Pvt Ltd',
    rating: 5,
    comment: 'Safe worksite and ₹850 paid via UPI immediately after shift.',
    proofImages: [
      {
        url: 'https://firebasestorage.googleapis.com/v0/b/worklink.appspot.com/o/reviews%2Fworker_uid_1%2Fupi.jpg?alt=media',
        storagePath: 'reviews/worker_uid_1/app_completed_1/upi_receipt.jpg',
        fileName: 'upi_receipt.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 98_000,
      },
    ],
    verificationStatus: 'approved',
    createdAt: '2026-05-01T18:10:00.000Z',
    updatedAt: '2026-05-01T18:35:00.000Z',
  },
];

function baseContext(overrides: Record<string, unknown> = {}) {
  return {
    portalMode: 'worker',
    setPortalMode: vi.fn(),
    darkMode: false,
    toggleDarkMode: vi.fn(),
    isDemoMode: false,
    isAdmin: false,
    unreadNotificationCount: 0,
    logoutUser: vi.fn(),
    currentUser: workerUser,
    workerProfile: {
      name: workerUser.name,
      phone: workerUser.phone,
      upiId: workerUser.upiId,
      city: 'Mumbai',
      aadhaarVerified: true,
      skills: workerUser.skills || [],
      bio: '',
      badgeCount: 5,
      completedJobsCount: 5,
      rating: 5,
    },
    jobs: [sampleJob],
    applications: [completedApp],
    reviews: mutualReviews,
    selectedCategory: 'All',
    setSelectedCategory: vi.fn(),
    selectedRadius: 10,
    setSelectedRadius: vi.fn(),
    minWageFilter: 0,
    setMinWageFilter: vi.fn(),
    minRatingFilter: 0,
    setMinRatingFilter: vi.fn(),
    sortBy: 'distance',
    setSortBy: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    viewMode: 'list',
    setViewMode: vi.fn(),
    detectLocationNonce: 0,
    selectedCity: 'Mumbai',
    setSelectedCity: vi.fn(),
    userCoords: { lat: 19.076, lng: 72.8777, isGeo: false, addressName: 'Mumbai' },
    setUserCoords: vi.fn(),
    applyToJob: vi.fn(),
    startShiftCheckIn: vi.fn(),
    cancelApplication: vi.fn(),
    approveWorkerApplication: vi.fn(),
    completeWorkerShift: vi.fn(),
    updateEmployerJob: vi.fn(),
    deleteEmployerJob: vi.fn(),
    pinnedJobIds: [],
    togglePinShiftOffline: vi.fn(),
    showToast: vi.fn(),
    isOnline: true,
    savedShifts: [],
    pendingSyncCount: 0,
    lastCachedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Mutual Proof-Backed Reviews Across Worker and Employer', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('allows Worker to click Employer rating on a job card and inspect Employer reviews + proof photos', async () => {
    const user = userEvent.setup();
    mockUseWorkLink.mockReturnValue(baseContext({ currentUser: workerUser, portalMode: 'worker' }));

    render(
      <LanguageProvider>
        <WorkerDashboard onOpenEditProfileModal={vi.fn()} />
      </LanguageProvider>
    );

    const viewEmployerReviewsBtn = screen.getByRole('button', { name: /4\.8 ★.*1 reviews/i });
    await user.click(viewEmployerReviewsBtn);

    expect(screen.getByText(/Proof-Backed Reviews & Photos/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Safe worksite and ₹850 paid via UPI immediately after shift/i).length
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByAltText('upi_receipt.jpg').length).toBeGreaterThanOrEqual(2);
  });

  it('shows Employer review comment and uploaded proof photo inside WorkerShiftsTracker', () => {
    mockUseWorkLink.mockReturnValue(baseContext({ currentUser: workerUser, portalMode: 'worker' }));

    render(
      <LanguageProvider>
        <WorkerShiftsTracker isOpen onClose={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.getByText(/Verified Employer Rating Received/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Arrived on time and wore safety gear throughout the shift/i)
    ).toBeInTheDocument();
    expect(screen.getByAltText('site_photo.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('upi_receipt.jpg')).toBeInTheDocument();
  });

  it('allows Employer to inspect Worker past proof reviews before approving AND view both sides on completed shifts', async () => {
    const user = userEvent.setup();
    mockUseWorkLink.mockReturnValue(
      baseContext({
        currentUser: employerUser,
        portalMode: 'employer',
        applications: [pendingApp, completedApp],
      })
    );

    render(
      <LanguageProvider>
        <ApplicantManagerModal isOpen onClose={vi.fn()} />
      </LanguageProvider>
    );

    // Completed shift displays BOTH Employer->Worker and Worker->Employer reviews with proof thumbnails
    expect(screen.getByText(/Employer Review of Worker/i)).toBeInTheDocument();
    expect(screen.getByText(/Worker Review of Employer/i)).toBeInTheDocument();
    expect(screen.getByAltText('site_photo.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('upi_receipt.jpg')).toBeInTheDocument();

    // Pending applicant has clickable Worker Reviews badge opening modal
    const workerReviewButtons = screen.getAllByRole('button', { name: /Worker Reviews/i });
    await user.click(workerReviewButtons[0]);

    expect(screen.getByText(/Proof-Backed Reviews & Photos/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Arrived on time and wore safety gear throughout the shift/i).length
    ).toBeGreaterThanOrEqual(2);
  });

  it('shows Mutual Proof-Backed Reviews summary card and full modal on EmployerDashboard', async () => {
    const user = userEvent.setup();
    mockUseWorkLink.mockReturnValue(
      baseContext({
        currentUser: employerUser,
        portalMode: 'employer',
        applications: [completedApp],
      })
    );

    render(
      <LanguageProvider>
        <EmployerDashboard
          onOpenPostJob={vi.fn()}
          onOpenApplicantManager={vi.fn()}
        />
      </LanguageProvider>
    );

    expect(screen.getByText(/Mutual Proof-Backed Reviews/i)).toBeInTheDocument();
    expect(screen.getByAltText('upi_receipt.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('site_photo.jpg')).toBeInTheDocument();

    const openAllBtn = screen.getByRole('button', { name: /View All Reviews/i });
    await user.click(openAllBtn);

    expect(screen.getByText(/Reviews Received \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Reviews Given \(1\)/i)).toBeInTheDocument();
  });

  it('shows expanded work reviews across Warehouse, Cleaning, Delivery, Security, Catering, and Construction in WorkReviewsCorner', async () => {
    const user = userEvent.setup();
    mockUseWorkLink.mockReturnValue(baseContext({ currentUser: workerUser, portalMode: 'worker' }));

    render(
      <LanguageProvider>
        <WorkerDashboard onOpenEditProfileModal={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.getByText(/Verified Work Reviews Corner/i)).toBeInTheDocument();
    const expandBtn = screen.getByRole('button', { name: /Show All \(/i });
    await user.click(expandBtn);

    expect(screen.getByAltText('warehouse_pallet_stack_proof.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('office_deep_cleaning_proof.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('delivery_parcel_dispatch_proof.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('night_gate_security_proof.jpg')).toBeInTheDocument();
  });
});
