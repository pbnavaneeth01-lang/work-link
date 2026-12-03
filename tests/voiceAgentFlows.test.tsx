import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider } from '../src/context/LanguageContext';
import { VoiceAgentProvider } from '../src/context/VoiceAgentContext';
import { VoiceAssistant } from '../src/components/UI/VoiceAssistant';
import { PostJobModal } from '../src/components/Employer/PostJobModal';
import { ProofReviewModal } from '../src/components/Reviews/ProofReviewModal';
import type { JobListing, WorkerApplication } from '../src/types';

const mockUseWorkLink = vi.fn();

vi.mock('../src/context/WorkLinkContext', () => ({
  useWorkLink: () => mockUseWorkLink(),
}));

class FakeSpeechRecognition {
  static latestInstance: FakeSpeechRecognition | null = null;
  continuous = true;
  interimResults = true;
  lang = 'en-IN';
  onstart: (() => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  constructor() {
    FakeSpeechRecognition.latestInstance = this;
  }

  start() {
    this.onstart?.();
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }

  emitFinalSpeech(text: string) {
    this.onresult?.({
      resultIndex: 0,
      results: {
        length: 1,
        0: {
          isFinal: true,
          0: { transcript: text },
        },
      },
    });
  }
}

const sampleJobs: JobListing[] = [
  {
    id: 'job_con_1',
    title: 'Construction Site Helper & Material Handler',
    description: 'Carry cement bags and clear debris.',
    category: 'Construction',
    payRateInr: 850,
    payType: 'daily',
    payoutSchedule: 'Instant UPI (GPay/PhonePe)',
    city: 'Bengaluru',
    neighborhood: 'Peenya',
    address: 'Plot 12, Peenya',
    coordinates: { x: 50, y: 50, lat: 13.0285, lng: 77.519 },
    spotsTotal: 4,
    spotsFilled: 1,
    startTime: 'Tomorrow, 8:00 AM',
    duration: '8 Hours',
    requiredGear: ['Hard Hat Provided'],
    employerId: 'emp_1',
    employer: {
      uid: 'emp_1',
      name: 'Rajesh Sharma',
      companyName: 'Apex Builders',
      verifiedStatus: true,
      rating: 4.8,
      reviewCount: 14,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const completedApplication: WorkerApplication = {
  id: 'app_done_1',
  jobId: 'job_con_1',
  jobTitle: 'Construction Site Helper & Material Handler',
  employerId: 'emp_1',
  employerUid: 'emp_1',
  employerName: 'Apex Builders',
  workerUid: 'user_1',
  workerName: 'Ramesh Kumar',
  appliedAt: '2026-01-01T09:00:00.000Z',
  status: 'shift_completed',
  amountEarnedInr: 850,
};

function makeContext(overrides: Record<string, unknown> = {}) {
  return {
    currentUser: {
      uid: 'user_1',
      name: 'Ramesh Kumar',
      role: 'employer',
      locationCity: 'Mumbai',
      skills: ['Construction Helper'],
      aadhaarVerified: false,
      verificationStatus: 'unverified',
    },
    isAdmin: false,
    isDemoMode: false,
    portalMode: 'employer',
    setPortalMode: vi.fn(),
    darkMode: false,
    toggleDarkMode: vi.fn(),
    selectedCategory: 'All',
    setSelectedCategory: vi.fn(),
    selectedCity: 'Bengaluru',
    setSelectedCity: vi.fn(),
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
    userCoords: { lat: 12.9716, lng: 77.5946, isGeo: false, addressName: 'Bengaluru' },
    showToast: vi.fn(),
    jobs: sampleJobs,
    applications: [completedApplication],
    unreadNotificationCount: 1,
    pendingSyncCount: 0,
    applyToJob: vi.fn().mockResolvedValue(undefined),
    cancelApplication: vi.fn().mockResolvedValue(undefined),
    startShiftCheckIn: vi.fn().mockResolvedValue(undefined),
    approveWorkerApplication: vi.fn().mockResolvedValue(undefined),
    rejectWorkerApplication: vi.fn().mockResolvedValue(true),
    completeWorkerShift: vi.fn().mockResolvedValue(true),
    markAllNotificationsRead: vi.fn().mockResolvedValue(undefined),
    togglePinShiftOffline: vi.fn(),
    syncOfflineQueueNow: vi.fn().mockResolvedValue(undefined),
    triggerDetectLocation: vi.fn(),
    clearFilters: vi.fn(),
    logoutUser: vi.fn().mockResolvedValue(undefined),
    postNewJob: vi.fn().mockResolvedValue(true),
    updateEmployerJob: vi.fn().mockResolvedValue(true),
    submitProofReview: vi.fn().mockResolvedValue({ id: 'rev_1' }),
    ...overrides,
  };
}

describe('Voice Agent Application-Wide Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    FakeSpeechRecognition.latestInstance = null;

    Object.defineProperty(window, 'SpeechRecognition', {
      configurable: true,
      writable: true,
      value: FakeSpeechRecognition,
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        speak: vi.fn(),
        cancel: vi.fn(),
      },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: class {
        text: string;
        lang = 'en-IN';
        rate = 1;
        pitch = 1;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(t: string) {
          this.text = t;
        }
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('fills, edits, navigates backward, confirms, and publishes PostJobModal completely by voice', async () => {
    const ctx = makeContext();
    mockUseWorkLink.mockReturnValue(ctx);
    const user = userEvent.setup();

    const Harness: React.FC = () => {
      const [postOpen, setPostOpen] = useState(false);
      return (
        <LanguageProvider>
          <VoiceAgentProvider>
            <PostJobModal isOpen={postOpen} onClose={() => setPostOpen(false)} />
            <VoiceAssistant
              onOpenEditProfile={vi.fn()}
              onOpenShifts={vi.fn()}
              onOpenPostJob={() => setPostOpen(true)}
            />
          </VoiceAgentProvider>
        </LanguageProvider>
      );
    };

    render(<Harness />);

    await user.click(screen.getByLabelText('Open Assistant command input'));
    const input = screen.getByLabelText('WorkLink Universal Assistant');

    const submitCmd = async (text: string) => {
      await user.clear(input);
      await user.type(input, text);
      await user.click(screen.getByLabelText('Confirm'));
    };

    await submitCmd('Create a new construction job');
    expect(await screen.findByText('Post Shift Opportunity')).toBeInTheDocument();
    expect(screen.getByText(/What is the job title\?/i)).toBeInTheDocument();

    // Title
    await submitCmd('Construction helper');
    // Pre-selected Construction category auto-advances to City
    expect(screen.getByText(/Which city is the worksite located in\?/i)).toBeInTheDocument();

    // City -> Address -> Description -> Salary
    await submitCmd('Bengaluru');
    await submitCmd('Peenya Industrial Estate, Bengaluru');
    await submitCmd('Assist mason with steel bar staging');
    await submitCmd('650');

    // Inline correction command & navigate back/forward check
    await submitCmd('Change the salary to 900 rupees');
    expect(screen.getAllByText(/Updated Salary \/ Pay Rate to 900/i).length).toBeGreaterThanOrEqual(1);

    await submitCmd('Go back to the previous field');
    expect(screen.getAllByText(/Moved back to Salary \/ Pay Rate/i).length).toBeGreaterThanOrEqual(1);

    await submitCmd('900'); // Re-answer salary -> Workers step
    await submitCmd('5'); // Spots -> Start time
    await submitCmd('Tomorrow at 8 AM'); // Start time -> Duration
    await submitCmd('8 Hours'); // Duration -> Summary readback & confirmation

    expect(screen.getAllByText(/Pay ₹900.*5 worker\(s\).*Say confirm to publish/i).length).toBeGreaterThanOrEqual(1);

    await submitCmd('yes confirm');

    await waitFor(() => {
      expect(ctx.postNewJob).toHaveBeenCalledTimes(1);
    });
    expect(ctx.postNewJob).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Construction helper',
        category: 'Construction',
        city: 'Bengaluru',
        payRateInr: 900,
        spotsTotal: 5,
      })
    );
  });

  it('never allows ProofReviewModal submission without an uploaded proof image', async () => {
    const ctx = makeContext({ portalMode: 'worker' });
    mockUseWorkLink.mockReturnValue(ctx);
    const user = userEvent.setup();

    const ProofHarness: React.FC = () => (
      <LanguageProvider>
        <VoiceAgentProvider>
          <ProofReviewModal isOpen={true} application={completedApplication} onClose={vi.fn()} />
          <VoiceAssistant
            onOpenEditProfile={vi.fn()}
            onOpenShifts={vi.fn()}
            onOpenPostJob={vi.fn()}
          />
        </VoiceAgentProvider>
      </LanguageProvider>
    );

    render(<ProofHarness />);

    await user.click(screen.getByLabelText('Open Assistant command input'));
    const input = screen.getByLabelText('WorkLink Universal Assistant');

    const submitCmd = async (text: string) => {
      await user.clear(input);
      await user.type(input, text);
      await user.click(screen.getByLabelText('Confirm'));
    };

    await submitCmd('Start proof review form');
    await submitCmd('5');
    await submitCmd('Safe site and instant UPI payout');
    await submitCmd('Submit the form');

    expect(ctx.submitProofReview).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/must upload at least 1 real proof photo before submitting/i).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('handles wake word, duplicate suppression, RBAC guard, spoken confirmation, and tab background pause', async () => {
    const ctx = makeContext({ portalMode: 'worker' });
    mockUseWorkLink.mockReturnValue(ctx);
    const user = userEvent.setup();

    render(
      <LanguageProvider>
        <VoiceAgentProvider>
          <VoiceAssistant
            onOpenEditProfile={vi.fn()}
            onOpenShifts={vi.fn()}
            onOpenPostJob={vi.fn()}
            onOpenAdmin={vi.fn()}
          />
        </VoiceAgentProvider>
      </LanguageProvider>
    );

    // Activate wake-word standby mode
    await user.click(screen.getByLabelText('"Hey WorkLink" Wake Word'));
    const recog = FakeSpeechRecognition.latestInstance;
    expect(recog).toBeTruthy();

    // Chatter without wake word ignored cleanly in standby
    act(() => {
      recog!.emitFinalSpeech('random background noise talking');
    });
    expect(ctx.toggleDarkMode).not.toHaveBeenCalled();

    // Wake word + command executes immediately
    act(() => {
      recog!.emitFinalSpeech('Hey WorkLink switch to dark mode');
    });
    await waitFor(() => {
      expect(ctx.toggleDarkMode).toHaveBeenCalledTimes(1);
    });

    // Duplicate command inside window is suppressed cleanly
    act(() => {
      recog!.emitFinalSpeech('Hey WorkLink switch to dark mode');
    });
    expect(ctx.toggleDarkMode).toHaveBeenCalledTimes(1);

    // Non-admin trying open admin is denied
    act(() => {
      recog!.emitFinalSpeech('Hey WorkLink open admin');
    });
    await waitFor(() => {
      expect(
        screen.getAllByText(/restricted to authorized WorkLink administrators/i).length
      ).toBeGreaterThanOrEqual(1);
    });

    // Apply requires confirmation and executes only after spoken confirmation
    act(() => {
      recog!.emitFinalSpeech('Hey WorkLink apply for construction');
    });
    expect(ctx.applyToJob).not.toHaveBeenCalled();
    expect(await screen.findByText(/Apply for "Construction Site Helper/i)).toBeInTheDocument();

    act(() => {
      recog!.emitFinalSpeech('yes confirm');
    });
    await waitFor(() => {
      expect(ctx.applyToJob).toHaveBeenCalledWith('job_con_1');
    });

    // Background tab visibility honestly pauses capture
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getAllByText(/browser tab went into the background/i).length).toBeGreaterThanOrEqual(
      1
    );
  });
});
