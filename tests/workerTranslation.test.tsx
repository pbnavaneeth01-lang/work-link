import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ENGLISH_DICTIONARY,
  HINDI_DICTIONARY,
  KANNADA_DICTIONARY,
  LanguageProvider,
} from '../src/context/LanguageContext';
import { Navbar } from '../src/components/Navigation/Navbar';
import { WorkerDashboard } from '../src/components/Worker/WorkerDashboard';
import { JobListing, WorkerApplication } from '../src/types';

const mockUseWorkLink = vi.fn();

vi.mock('../src/context/WorkLinkContext', () => ({
  useWorkLink: () => mockUseWorkLink(),
}));

const sampleJobs: JobListing[] = [
  {
    id: 'job_test_1',
    title: 'Construction Site Helper & Material Handler',
    description:
      'Assist mason and site engineer with carrying cement bags, organizing steel rebar staging, and clearing debris on active commercial build site.',
    category: 'Construction',
    payRateInr: 850,
    payType: 'daily',
    payoutSchedule: 'Instant UPI (GPay/PhonePe)',
    city: 'Mumbai',
    neighborhood: 'Andheri East',
    coordinates: { lat: 19.1136, lng: 72.8697, x: 48, y: 46 },
    spotsTotal: 4,
    spotsFilled: 1,
    startTime: 'Tomorrow, 7:30 AM',
    duration: '8 Hours',
    requiredGear: ['Hard Hat Provided', 'Safety Shoes Required'],
    employer: {
      uid: 'emp_1',
      name: 'Rajesh Sharma',
      companyName: 'Apex Infrastructure Pvt Ltd',
      verifiedStatus: true,
      rating: 4.8,
      reviewCount: 24,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const sampleApps: WorkerApplication[] = [
  {
    id: 'app_test_1',
    jobId: 'job_test_1',
    jobTitle: 'Construction Site Helper & Material Handler',
    workerUid: 'worker_1',
    workerName: 'Ramesh Kumar',
    workerRating: 4.7,
    employerUid: 'emp_1',
    employerName: 'Apex Infrastructure Pvt Ltd',
    appliedAt: '2026-01-01T08:00:00.000Z',
    status: 'pending',
    amountEarnedInr: 850,
  },
];

function makeWorkerContext() {
  return {
    portalMode: 'worker',
    setPortalMode: vi.fn(),
    darkMode: false,
    toggleDarkMode: vi.fn(),
    isDemoMode: false,
    isAdmin: false,
    unreadNotificationCount: 0,
    logoutUser: vi.fn(),
    currentUser: {
      uid: 'worker_1',
      name: 'Ramesh Kumar',
      role: 'worker',
      locationCity: 'Mumbai',
      skills: ['Construction Helper', 'Masonry'],
      aadhaarVerified: false,
      verificationStatus: 'pending_review',
    },
    workerProfile: {
      uid: 'worker_1',
      name: 'Ramesh Kumar',
      city: 'Mumbai',
      skills: ['Construction Helper', 'Masonry'],
      rating: 4.7,
      completedJobsCount: 3,
      totalEarningsInr: 2550,
    },
    jobs: sampleJobs,
    applications: sampleApps,
    reviews: [],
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
    pinnedJobIds: [],
    togglePinShiftOffline: vi.fn(),
    showToast: vi.fn(),
    isOnline: true,
    savedShifts: [],
    pendingSyncCount: 0,
  };
}

describe('Worker Portal Complete Translation Coverage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    mockUseWorkLink.mockReturnValue(makeWorkerContext());
  });

  it('maintains 100% key parity across ENGLISH, KANNADA, and HINDI dictionaries', () => {
    const enKeys = Object.keys(ENGLISH_DICTIONARY);
    for (const key of enKeys) {
      expect(KANNADA_DICTIONARY[key], `Missing Kannada key: ${key}`).toBeTruthy();
      expect(HINDI_DICTIONARY[key], `Missing Hindi key: ${key}`).toBeTruthy();
    }
  });

  it('switches every Worker Portal label, status badge, category, and job card cleanly between EN, HI, and KN', async () => {
    const user = userEvent.setup();

    render(
      <LanguageProvider>
        <Navbar
          onOpenPostJobModal={vi.fn()}
          onOpenShiftsDrawer={vi.fn()}
          onOpenAuthModal={vi.fn()}
          onOpenEditProfileModal={vi.fn()}
        />
        <WorkerDashboard onOpenEditProfileModal={vi.fn()} />
      </LanguageProvider>
    );

    // 1. Default English checks
    expect(screen.getByText('Nearby Daily Jobs & Immediate Shifts Across India')).toBeInTheDocument();
    expect(screen.getByText('Applied Jobs & Shifts')).toBeInTheDocument();
    expect(screen.getByText('My Profile Skills')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
    expect(screen.getByText('Applied')).toBeInTheDocument();
    expect(screen.getByText('Cancel Application')).toBeInTheDocument();
    expect(screen.getByText('Edit Photo')).toBeInTheDocument();

    // 2. Switch to Hindi ('hi') via Navbar LanguageSelector
    const langSelect = screen.getByDisplayValue(/English/i);
    await user.selectOptions(langSelect, 'hi');

    await waitFor(() => {
      expect(
        screen.getByText('भारत भर में नजदीकी दैनिक नौकरियां एवं तत्काल शिफ्ट्स')
      ).toBeInTheDocument();
    });
    expect(screen.getByText('आवेदित नौकरियां एवं शिफ्ट्स')).toBeInTheDocument();
    expect(screen.getByText('मेरी प्रोफ़ाइल कौशल')).toBeInTheDocument();
    expect(screen.getByText('लंबित')).toBeInTheDocument();
    expect(screen.getByText('आवेदित')).toBeInTheDocument();
    expect(screen.getByText('आवेदन रद्द करें')).toBeInTheDocument();
    expect(screen.getByText('फोटो बदलें')).toBeInTheDocument();
    expect(screen.getByText('/ दिन')).toBeInTheDocument();
    expect(screen.getAllByText('निर्माण स्थल सहायक एवं सामग्री हैंडलर').length).toBeGreaterThanOrEqual(2);

    // Leftover English strings should not appear in localized UI elements
    expect(screen.queryByText('Applied Jobs & Shifts')).not.toBeInTheDocument();
    expect(screen.queryByText('PENDING')).not.toBeInTheDocument();
    expect(screen.queryByText('Cancel Application')).not.toBeInTheDocument();

    // 3. Switch to Kannada ('kn') via Navbar LanguageSelector
    await user.selectOptions(langSelect, 'kn');

    await waitFor(() => {
      expect(
        screen.getByText('ಭಾರತದಾದ್ಯಂತ ಸಮೀಪದ ದೈನಂದಿನ ಕೆಲಸಗಳು ಮತ್ತು ಶಿಫ್ಟ್‌ಗಳು')
      ).toBeInTheDocument();
    });
    expect(screen.getByText('ಅನ್ವಯಿಸಲಾದ ಕೆಲಸಗಳು ಮತ್ತು ಶಿಫ್ಟ್‌ಗಳು')).toBeInTheDocument();
    expect(screen.getByText('ನನ್ನ ಪ್ರೊಫೈಲ್ ಕೌಶಲ್ಯಗಳು')).toBeInTheDocument();
    expect(screen.getByText('ಬಾಕಿ ಇದೆ')).toBeInTheDocument();
    expect(screen.getByText('ಅನ್ವಯಿಸಲಾಗಿದೆ')).toBeInTheDocument();
    expect(screen.getByText('ಅರ್ಜಿಯನ್ನು ರದ್ದುಗೊಳಿಸಿ')).toBeInTheDocument();
    expect(screen.getByText('ಫೋಟೋ ಬದಲಿಸಿ')).toBeInTheDocument();
    expect(screen.getByText('/ ದಿನ')).toBeInTheDocument();
    expect(screen.getAllByText('ನಿರ್ಮಾಣ ಸ್ಥಳದ ಸಹಾಯಕ ಮತ್ತು ಸಾಮಗ್ರಿ ನಿರ್ವಹಣೆ').length).toBeGreaterThanOrEqual(2);
  });
});
