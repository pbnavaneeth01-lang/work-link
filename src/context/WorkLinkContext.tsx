/**
 * @file WorkLinkContext.tsx
 * @description Global React Context provider coordinating real Firebase Authentication,
 * explicit offline Demo Mode, real-time Firestore synchronization, atomic transactions,
 * derived stats, and Worker/Employer domain workflows.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  WORKLINK_ADMIN_EMAIL,
  type PortalMode,
  type JobCategory,
  type JobListing,
  type WorkerApplication,
  type WorkerProfile,
  type UserAccount,
  type ToastItem,
  type ProofReview,
  type ProofImageMeta,
  type AppNotification,
  type WorkerSortBy,
} from '../types';
import {
  INITIAL_JOBS,
  INITIAL_APPLICATIONS,
  INITIAL_DEMO_PROOF_REVIEWS,
  DEMO_WORKER_USER,
  DEMO_EMPLOYER_USER,
} from '../data/initialWorkData';
import {
  db,
  auth,
  testFirestoreConnection,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  onSnapshot,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  runTransaction,
} from 'firebase/firestore';
import { isValidAvatarSource, DEFAULT_AVATAR_URL } from '../lib/avatarUtils';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  buildSavedShiftSnapshots,
  clearOfflineShiftCache,
  enqueueOfflineSyncAction,
  getLastCachedTimestamp,
  getPendingSyncActions,
  getPinnedShiftIds,
  getSavedShiftsFromCache,
  removeOfflineSyncAction,
  savePinnedShiftIds,
  saveShiftsToCache,
  type SavedShiftSnapshot,
} from '../lib/offlineShiftCache';
import { securityGuard } from '../services/SecurityService';
import { jobService, type NewJobInput } from '../services/JobService';
import { applicationService } from '../services/ApplicationService';
import {
  submitProofReviewToCloud,
  moderateProofReviewInCloud,
  computeApprovedRatingStats,
} from '../services/ReviewService';
import {
  persistNotificationToFirestore,
  markNotificationReadInFirestore,
  markAllNotificationsReadInFirestore,
} from '../services/NotificationService';
import { getDefaultCityCoords } from '../lib/geoUtils';

export interface UserLocationCoords {
  lat: number;
  lng: number;
  isGeo: boolean;
  addressName?: string;
}

/** Public API exposed to components via `useWorkLink()`. */
interface WorkLinkContextType {
  isAppLoading: boolean;
  isDemoMode: boolean;
  isAdmin: boolean;
  portalMode: PortalMode;
  setPortalMode: (mode: PortalMode) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  currentUser: UserAccount | null;
  enterDemoMode: (role: PortalMode) => void;
  loginWithGoogle: (
    roleOverride?: PortalMode,
    onboardingOverrides?: Partial<UserAccount>
  ) => Promise<void>;
  submitVerificationRequest: (refLabel: string) => Promise<void>;
  updateUserProfile: (updatedFields: Partial<UserAccount>) => Promise<void>;
  updateProfileAvatar: (avatarUrl: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  selectedCategory: JobCategory;
  setSelectedCategory: (category: JobCategory) => void;
  selectedRadius: number;
  setSelectedRadius: (radius: number) => void;
  minWageFilter: number;
  setMinWageFilter: (wage: number) => void;
  minRatingFilter: number;
  setMinRatingFilter: (rating: number) => void;
  sortBy: WorkerSortBy;
  setSortBy: (sort: WorkerSortBy) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  viewMode: 'list' | 'map';
  setViewMode: (mode: 'list' | 'map') => void;
  selectedCity: string;
  setSelectedCity: (city: string) => void;
  userCoords: UserLocationCoords | null;
  setUserCoords: (coords: UserLocationCoords | null) => void;
  detectLocationNonce: number;
  triggerDetectLocation: () => void;
  clearFilters: () => void;
  jobs: JobListing[];
  applications: WorkerApplication[];
  reviews: ProofReview[];
  notifications: AppNotification[];
  unreadNotificationCount: number;
  workerProfile: WorkerProfile;
  applyToJob: (jobId: string) => Promise<void>;
  cancelApplication: (appId: string) => Promise<void>;
  postNewJob: (jobData: NewJobInput) => Promise<boolean>;
  updateEmployerJob: (
    jobId: string,
    updates: Partial<NewJobInput> & { status?: JobListing['status'] }
  ) => Promise<boolean>;
  deleteEmployerJob: (jobId: string) => Promise<boolean>;
  startShiftCheckIn: (appId: string) => Promise<void>;
  approveWorkerApplication: (appId: string) => Promise<void>;
  rejectWorkerApplication: (appId: string) => Promise<boolean>;
  completeWorkerShift: (appId: string) => Promise<boolean>;
  submitProofReview: (
    appId: string,
    rating: number,
    comment: string,
    proofImages: ProofImageMeta[]
  ) => Promise<ProofReview>;
  moderateProofReview: (
    review: ProofReview,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ) => Promise<void>;
  fetchPendingVerificationUsers: () => Promise<UserAccount[]>;
  moderateUserVerification: (userUid: string, approve: boolean) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  isOnline: boolean;
  savedShifts: SavedShiftSnapshot[];
  pinnedJobIds: string[];
  pendingSyncCount: number;
  lastCachedAt: string | null;
  togglePinShiftOffline: (jobId: string) => void;
  syncOfflineQueueNow: () => Promise<void>;
}

const WorkLinkContext = createContext<WorkLinkContextType | undefined>(undefined);

const MAX_OFFLINE_RETRIES = 5;

/** Normalizes raw job records from Firestore so all UI fields are strictly typed and coords preserved. */
function normalizeJob(
  raw: Partial<JobListing> & { employerId?: string },
  fallbackId?: string
): JobListing {
  const emp = (raw.employer ?? {}) as Partial<JobListing['employer']>;
  const coords = (raw.coordinates ?? {}) as Partial<JobListing['coordinates']>;
  const resolvedEmployerId = String(raw.employerId || emp.id || '');
  return {
    id: String(raw.id || fallbackId || ''),
    employerId: resolvedEmployerId,
    title: String(raw.title || 'Untitled Shift'),
    category: (raw.category as JobCategory) || 'Construction',
    description: String(raw.description || ''),
    address: String(raw.address || ''),
    neighborhood: String(raw.neighborhood || 'Local Area'),
    city: String(raw.city || 'Mumbai'),
    distanceKm: typeof raw.distanceKm === 'number' ? raw.distanceKm : undefined,
    coordinates: {
      x: typeof coords.x === 'number' ? coords.x : 50,
      y: typeof coords.y === 'number' ? coords.y : 50,
      lat: typeof coords.lat === 'number' && Number.isFinite(coords.lat) ? coords.lat : undefined,
      lng: typeof coords.lng === 'number' && Number.isFinite(coords.lng) ? coords.lng : undefined,
    },
    payRateInr: typeof raw.payRateInr === 'number' ? raw.payRateInr : 0,
    payType: raw.payType === 'hourly' || raw.payType === 'project' ? raw.payType : 'daily',
    payoutSchedule: raw.payoutSchedule || 'Instant UPI (GPay/PhonePe)',
    spotsTotal: typeof raw.spotsTotal === 'number' ? raw.spotsTotal : 1,
    spotsFilled: typeof raw.spotsFilled === 'number' ? raw.spotsFilled : 0,
    startTime: String(raw.startTime || ''),
    duration: String(raw.duration || '8 Hours'),
    requiredGear: Array.isArray(raw.requiredGear) ? raw.requiredGear.filter(Boolean) : [],
    employer: {
      id: resolvedEmployerId,
      name: String(emp.name || 'Employer'),
      companyName: String(emp.companyName || emp.name || 'Registered Employer'),
      rating: typeof emp.rating === 'number' ? emp.rating : 0,
      reviewCount: typeof emp.reviewCount === 'number' ? emp.reviewCount : 0,
      verifiedStatus: typeof emp.verifiedStatus === 'boolean' ? emp.verifiedStatus : false,
      badgeText: String(emp.badgeText || ''),
      avatar: typeof emp.avatar === 'string' ? emp.avatar : '',
      locationCity: String(emp.locationCity || raw.city || 'Mumbai'),
    },
    status: (raw.status as JobListing['status']) || 'open',
    createdAt: String(raw.createdAt || new Date().toISOString()),
  };
}

function buildHonestNewAccount(
  fbUser: FirebaseUser,
  role: PortalMode,
  overrides?: Partial<UserAccount>
): UserAccount {
  const candidateName =
    overrides?.name?.trim() ||
    fbUser.displayName?.trim() ||
    fbUser.email?.split('@')[0]?.trim() ||
    'WorkLink User';
  const safeName = (candidateName.length >= 2 ? candidateName : 'WorkLink User').slice(0, 100);
  const safeSkills = Array.isArray(overrides?.skills)
    ? overrides.skills
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 60))
        .slice(0, 30)
    : [];

  const account: UserAccount = {
    uid: fbUser.uid,
    name: safeName,
    phone: (overrides?.phone?.trim() || fbUser.phoneNumber || '').slice(0, 30),
    email: (overrides?.email?.trim() || fbUser.email || '').slice(0, 150),
    role: role === 'employer' ? 'employer' : 'worker',
    aadhaarVerified: false,
    verificationStatus: 'unverified',
    upiId: (overrides?.upiId?.trim() || '').slice(0, 80),
    locationCity: (overrides?.locationCity?.trim() || 'Mumbai').slice(0, 60),
    rating: 0,
    completedJobsCount: 0,
    totalEarningsInr: 0,
    avatar:
      overrides?.avatar && isValidAvatarSource(overrides.avatar)
        ? overrides.avatar.trim()
        : fbUser.photoURL && isValidAvatarSource(fbUser.photoURL)
          ? fbUser.photoURL
          : DEFAULT_AVATAR_URL,
    skills: safeSkills,
    bio: (overrides?.bio || '').slice(0, 1000),
  };

  if (typeof overrides?.verificationRef === 'string' && overrides.verificationRef.trim()) {
    account.verificationRef = overrides.verificationRef.trim().slice(0, 120);
  }

  return account;
}

function getInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem('worklink_dark_mode');
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

export const WorkLinkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAppLoading, setIsAppLoading] = useState<boolean>(true);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [portalMode, setPortalModeState] = useState<PortalMode>('worker');
  const [darkMode, setDarkMode] = useState<boolean>(getInitialDarkMode);
  const [isFirebaseAuthed, setIsFirebaseAuthed] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const isDemoModeRef = useRef(isDemoMode);
  isDemoModeRef.current = isDemoMode;
  const authFlowPromiseRef = useRef<Promise<unknown> | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<JobCategory>('All');
  const [selectedRadius, setSelectedRadius] = useState<number>(10);
  const [minWageFilter, setMinWageFilter] = useState<number>(0);
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<WorkerSortBy>('wage_desc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedCity, setSelectedCityState] = useState<string>(() => {
    try {
      return localStorage.getItem('worklink_selected_city') || 'Mumbai';
    } catch {
      return 'Mumbai';
    }
  });
  const [userCoords, setUserCoords] = useState<UserLocationCoords | null>(null);
  const [detectLocationNonce, setDetectLocationNonce] = useState<number>(0);

  const [rawJobs, setRawJobs] = useState<JobListing[]>([]);
  const [applications, setApplications] = useState<WorkerApplication[]>([]);
  const [reviews, setReviews] = useState<ProofReview[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Set<number>>(new Set());

  // Offline PWA & IndexedDB saved shift snapshot state
  const isOnline = useOnlineStatus();
  const [pinnedJobIds, setPinnedJobIds] = useState<string[]>(() => getPinnedShiftIds());
  const [priorSnapshots, setPriorSnapshots] = useState<SavedShiftSnapshot[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [lastCachedAt, setLastCachedAt] = useState<string | null>(() => getLastCachedTimestamp());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastItem['type'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      const timerId = window.setTimeout(() => {
        toastTimersRef.current.delete(timerId);
        dismissToast(id);
      }, 4000);
      toastTimersRef.current.add(timerId);
    },
    [dismissToast]
  );

  // Clean up any pending toast dismissal timeouts on unmount
  useEffect(() => {
    return () => {
      toastTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      toastTimersRef.current.clear();
    };
  }, []);

  // Apply Tailwind `dark` class to root HTML element & persist non-sensitive theme preference
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('worklink_dark_mode', String(darkMode));
    } catch {
      // Ignore storage quota errors
    }
  }, [darkMode]);

  const setSelectedCity = useCallback((city: string) => {
    setSelectedCityState(city);
    try {
      localStorage.setItem('worklink_selected_city', city);
    } catch {
      // Ignore storage errors
    }
  }, []);

  /** Switches theme without reading stale state in toast message. */
  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      showToast(next ? 'Dark theme active' : 'Light theme active', 'info');
      return next;
    });
  };

  /** Switches active portal and persists role (`worker` <-> `employer`) to Firestore or Demo Mode. */
  const setPortalMode = useCallback(
    (mode: PortalMode) => {
      if (!currentUser) {
        setPortalModeState(mode);
        return;
      }

      if (portalMode === mode && currentUser.role === mode) {
        return;
      }

      if (isDemoMode) {
        const nextDemoUser: UserAccount =
          currentUser.uid === DEMO_WORKER_USER.uid || currentUser.uid === DEMO_EMPLOYER_USER.uid
            ? {
                ...(mode === 'employer' ? DEMO_EMPLOYER_USER : DEMO_WORKER_USER),
                avatar: currentUser.avatar || (mode === 'employer' ? DEMO_EMPLOYER_USER.avatar : DEMO_WORKER_USER.avatar),
              }
            : { ...currentUser, role: mode };

        setCurrentUser(nextDemoUser);
        securityGuard.setCurrentUser(nextDemoUser);
        setPortalModeState(mode);
        showToast(
          mode === 'employer'
            ? 'Switched to Employer Portal (Demo) — post shifts and manage applicants.'
            : 'Switched to Worker Portal (Demo) — browse nearby shifts and track earnings.',
          'info'
        );
        return;
      }

      const prevPortalMode = portalMode;
      const prevUser = currentUser;
      const updatedUser: UserAccount = { ...currentUser, role: mode };

      setPortalModeState(mode);
      setCurrentUser(updatedUser);
      securityGuard.setCurrentUser(updatedUser);

      if (auth.currentUser && auth.currentUser.uid === currentUser.uid) {
        const fbUser = auth.currentUser;
        const userRef = doc(db, 'users', currentUser.uid);
        void updateDoc(userRef, { role: mode })
          .catch(async (err: unknown) => {
            const code = (err as { code?: string })?.code;
            if (code === 'not-found') {
              const createdDoc = buildHonestNewAccount(fbUser, mode, updatedUser);
              await setDoc(userRef, createdDoc);
              return;
            }
            throw err;
          })
          .then(() => {
            showToast(
              mode === 'employer'
                ? 'Switched to Employer Portal — post shifts and manage crew.'
                : 'Switched to Worker Portal — discover nearby shifts and apply.',
              'success'
            );
          })
          .catch((err: unknown) => {
            setPortalModeState(prevPortalMode);
            setCurrentUser(prevUser);
            securityGuard.setCurrentUser(prevUser);
            try {
              handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
            } catch {
              // Logged structured FirestoreErrorInfo
            }
            const msg = err instanceof Error ? err.message : 'Unable to switch portal role.';
            showToast(msg, 'error');
          });
      } else {
        showToast(
          mode === 'employer' ? 'Switched to Employer Portal.' : 'Switched to Worker Portal.',
          'info'
        );
      }
    },
    [currentUser, portalMode, isDemoMode, showToast]
  );

  // Hydrate full shift snapshots and pending sync queue from IndexedDB on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const [cachedShifts, queued] = await Promise.all([
        getSavedShiftsFromCache(),
        getPendingSyncActions(),
      ]);
      if (!active) return;
      if (cachedShifts.length > 0) {
        setPriorSnapshots(cachedShifts);
      }
      setPendingSyncCount(queued.length);
    })();
    return () => {
      active = false;
    };
  }, []);

  const hydrateFirestoreUser = useCallback(async (fbUser: FirebaseUser): Promise<void> => {
    const userPath = `users/${fbUser.uid}`;
    const userRef = doc(db, 'users', fbUser.uid);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    // Determine admin privileges cleanly
    const emailRootAdmin =
      fbUser.emailVerified === true && fbUser.email === WORKLINK_ADMIN_EMAIL;
    let adminRecordExists = false;
    if (!emailRootAdmin) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
        adminRecordExists = adminSnap.exists();
      } catch {
        adminRecordExists = false;
      }
    }
    setIsAdmin(emailRootAdmin || adminRecordExists);

    if (snap.exists()) {
      const remoteUser = snap.data() as Partial<UserAccount>;
      const base = buildHonestNewAccount(
        fbUser,
        remoteUser.role === 'employer' ? 'employer' : 'worker',
        remoteUser
      );
      const hydrated: UserAccount = {
        ...base,
        aadhaarVerified: Boolean(remoteUser.aadhaarVerified),
        verificationStatus:
          remoteUser.verificationStatus ||
          (remoteUser.aadhaarVerified ? 'verified' : 'unverified'),
        rating: typeof remoteUser.rating === 'number' ? remoteUser.rating : 0,
        completedJobsCount:
          typeof remoteUser.completedJobsCount === 'number'
            ? remoteUser.completedJobsCount
            : 0,
        totalEarningsInr:
          typeof remoteUser.totalEarningsInr === 'number' ? remoteUser.totalEarningsInr : 0,
      };
      setCurrentUser(hydrated);
      securityGuard.setCurrentUser(hydrated);
      setPortalModeState(hydrated.role);
      setSelectedCityState(hydrated.locationCity || 'Mumbai');
      return;
    }

    // Brand-new Firebase user without a profile doc yet: honest zero defaults
    const starter = buildHonestNewAccount(
      fbUser,
      emailRootAdmin ? 'employer' : 'worker'
    );
    try {
      await setDoc(userRef, starter);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }
    setCurrentUser(starter);
    securityGuard.setCurrentUser(starter);
    setPortalModeState(starter.role);
    setSelectedCityState(starter.locationCity || 'Mumbai');
  }, []);

  // Firebase Auth listener: source of truth for real sessions
  useEffect(() => {
    let unmounted = false;
    const authTimeout = window.setTimeout(() => {
      if (!unmounted) setIsAppLoading(false);
    }, 5000);

    if (typeof auth.authStateReady === 'function') {
      void auth
        .authStateReady()
        .then(() => {
          if (!unmounted && !auth.currentUser && !authFlowPromiseRef.current) {
            window.clearTimeout(authTimeout);
            setIsAppLoading(false);
          }
        })
        .catch(() => {});
    }

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (authFlowPromiseRef.current) {
        try {
          await authFlowPromiseRef.current;
        } catch {
          // Handled cleanly by the initiating login/registration method
        }
      }

      if (unmounted) return;
      const activeUser = fbUser || auth.currentUser;
      window.clearTimeout(authTimeout);

      if (!activeUser) {
        setIsFirebaseAuthed(false);
        setIsAdmin(false);
        if (!isDemoModeRef.current) {
          setCurrentUser(null);
          securityGuard.setCurrentUser(null);
          setApplications([]);
          setReviews([]);
          setNotifications([]);
        }
        setIsAppLoading(false);
        return;
      }

      setIsDemoMode(false);
      setIsFirebaseAuthed(true);

      try {
        await hydrateFirestoreUser(activeUser);
      } catch (err: unknown) {
        console.error('Failed to restore or save user profile:', err);
        showToast(
          'Signed in, but could not load or save your Cloud profile. Check Firestore permissions or connection.',
          'error'
        );
      } finally {
        if (!unmounted) setIsAppLoading(false);
      }
    });

    return () => {
      unmounted = true;
      window.clearTimeout(authTimeout);
      unsubscribeAuth();
    };
  }, [hydrateFirestoreUser, showToast]);

  // Subscribe to public Firestore job listings (except in offline Demo Mode)
  useEffect(() => {
    if (isDemoMode) {
      setRawJobs(INITIAL_JOBS.map((j) => normalizeJob(j, j.id)));
      return;
    }

    void testFirestoreConnection();

    const unsubscribeJobs = onSnapshot(
      collection(db, 'jobs'),
      (snapshot) => {
        const loadedJobs = snapshot.docs
          .filter((docSnap) => Boolean(docSnap.data()?.title))
          .map((docSnap) => normalizeJob(docSnap.data() as Partial<JobListing>, docSnap.id));
        setRawJobs(loadedJobs);
      },
      (error) => {
        console.warn('Firestore jobs subscription notice:', error.message);
      }
    );

    return () => unsubscribeJobs();
  }, [isDemoMode]);

  // Subscribe to user-scoped applications in Firestore when authenticated (not Demo Mode)
  useEffect(() => {
    if (isDemoMode) return;
    if (!isFirebaseAuthed || !auth.currentUser || !currentUser) {
      setApplications([]);
      return;
    }

    const uid = auth.currentUser.uid;
    const filterField = portalMode === 'employer' ? 'employerId' : 'workerUid';
    const appsQuery = query(collection(db, 'applications'), where(filterField, '==', uid));

    const unsubscribeApps = onSnapshot(
      appsQuery,
      (snapshot) => {
        const loadedApps = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as WorkerApplication)
          .filter((app) => Boolean(app.jobId));
        setApplications(loadedApps);
      },
      (error) => {
        console.warn('Firestore applications subscription notice:', error.message);
      }
    );

    return () => unsubscribeApps();
  }, [isDemoMode, isFirebaseAuthed, currentUser?.uid, portalMode]);

  // Subscribe to proof-verified reviews using rule-compliant queries
  useEffect(() => {
    if (isDemoMode) {
      setReviews([...INITIAL_DEMO_PROOF_REVIEWS]);
      return;
    }
    if (!isFirebaseAuthed || !auth.currentUser || !currentUser) {
      setReviews([]);
      return;
    }

    const uid = auth.currentUser.uid;
    const reviewBuckets = new Map<string, Map<string, ProofReview>>();

    const syncMergedReviews = () => {
      const merged = new Map<string, ProofReview>();
      reviewBuckets.forEach((bucket) => {
        bucket.forEach((rev, id) => {
          merged.set(id, rev);
        });
      });
      const list = Array.from(merged.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      setReviews(list);
    };

    const unsubs: Array<() => void> = [];

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'reviews'),
          (snap) => {
            const bucket = new Map<string, ProofReview>();
            snap.docs.forEach((d) => bucket.set(d.id, d.data() as ProofReview));
            reviewBuckets.set('all', bucket);
            syncMergedReviews();
          },
          (err) => console.warn('Admin reviews subscription notice:', err.message)
        )
      );
    } else {
      const queries: Array<[string, ReturnType<typeof query>]> = [
        ['approved', query(collection(db, 'reviews'), where('verificationStatus', '==', 'approved'))],
        ['authored', query(collection(db, 'reviews'), where('reviewerUid', '==', uid))],
        ['received', query(collection(db, 'reviews'), where('revieweeUid', '==', uid))],
      ];
      queries.forEach(([key, q]) => {
        unsubs.push(
          onSnapshot(
            q,
            (snap) => {
              const bucket = new Map<string, ProofReview>();
              snap.docs.forEach((d) => bucket.set(d.id, d.data() as ProofReview));
              reviewBuckets.set(key, bucket);
              syncMergedReviews();
            },
            (err) => console.warn(`Reviews (${key}) subscription notice:`, err.message)
          )
        );
      });
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isDemoMode, isFirebaseAuthed, currentUser?.uid, isAdmin]);

  // Subscribe to owner-scoped notifications
  useEffect(() => {
    if (isDemoMode || !isFirebaseAuthed || !auth.currentUser || !currentUser) {
      setNotifications([]);
      return;
    }

    const uid = auth.currentUser.uid;
    const notifQuery = query(collection(db, 'notifications'), where('recipientUid', '==', uid));
    const unsub = onSnapshot(
      notifQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AppNotification)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setNotifications(list);
      },
      (err) => console.warn('Notifications subscription notice:', err.message)
    );

    return () => unsub();
  }, [isDemoMode, isFirebaseAuthed, currentUser?.uid]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Derive employer ratings & reviewCounts strictly from ADMIN-APPROVED proof reviews
  const jobs = useMemo<JobListing[]>(() => {
    if (isDemoMode) {
      return rawJobs;
    }
    return rawJobs.map((job) => {
      const empId = job.employerId || job.employer.id;
      const stats = computeApprovedRatingStats(reviews, empId);
      if (stats.count === 0) {
        return {
          ...job,
          employer: {
            ...job.employer,
            rating: 0,
            reviewCount: 0,
          },
        };
      }
      return {
        ...job,
        employer: {
          ...job.employer,
          rating: stats.average,
          reviewCount: stats.count,
        },
      };
    });
  }, [rawJobs, reviews, isDemoMode]);

  // Derive workerProfile dynamically from currentUser + completed applications + approved reviews
  const workerProfile = useMemo<WorkerProfile>(() => {
    const completedApps = applications.filter((a) => a.status === 'shift_completed');
    const derivedCompletedCount = completedApps.length;
    const stats = currentUser?.uid
      ? computeApprovedRatingStats(reviews, currentUser.uid)
      : { average: 0, count: 0 };

    return {
      name: currentUser?.name || '',
      phone: currentUser?.phone || '',
      upiId: currentUser?.upiId || '',
      city: currentUser?.locationCity || selectedCity || 'Mumbai',
      aadhaarVerified: Boolean(currentUser?.aadhaarVerified),
      skills: currentUser?.skills || [],
      bio: currentUser?.bio || '',
      badgeCount: derivedCompletedCount,
      completedJobsCount: derivedCompletedCount,
      rating: isDemoMode ? currentUser?.rating || 0 : stats.average,
    };
  }, [currentUser, applications, reviews, selectedCity, isDemoMode]);

  // Offline IndexedDB saved shifts cache
  const savedShifts = useMemo(
    () => buildSavedShiftSnapshots(jobs, applications, pinnedJobIds, priorSnapshots),
    [jobs, applications, pinnedJobIds, priorSnapshots]
  );

  useEffect(() => {
    if (!currentUser) return;
    void saveShiftsToCache(savedShifts).then(() => {
      setLastCachedAt(getLastCachedTimestamp() || new Date().toISOString());
    });
  }, [savedShifts, currentUser]);

  /** Enters explicit offline Demo Mode with seed data; never writes to Firestore. */
  const enterDemoMode = (role: PortalMode) => {
    const demoUser = role === 'employer' ? { ...DEMO_EMPLOYER_USER } : { ...DEMO_WORKER_USER };
    setIsDemoMode(true);
    setCurrentUser(demoUser);
    securityGuard.setCurrentUser(demoUser);
    setPortalModeState(role);
    setRawJobs(INITIAL_JOBS.map((j) => normalizeJob(j, j.id)));
    setApplications([...INITIAL_APPLICATIONS]);
    setReviews([...INITIAL_DEMO_PROOF_REVIEWS]);
    setSelectedCityState(demoUser.locationCity || 'Mumbai');
    showToast(
      `Entered Offline Demo Mode (${role}). Changes are local only and not saved to cloud.`,
      'info'
    );
  };

  /** Executes an explicit auth + Firestore sync while blocking onAuthStateChanged from racing it. */
  const runWithAuthFlowLock = <T,>(fn: () => Promise<T>): Promise<T> => {
    let releaseLock!: () => void;
    const lockPromise = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    authFlowPromiseRef.current = lockPromise;
    return fn().finally(() => {
      if (authFlowPromiseRef.current === lockPromise) {
        authFlowPromiseRef.current = null;
      }
      releaseLock();
    });
  };

  /** Real Firebase Google Sign-In. Creates honest users/{uid} if missing without overwriting existing profiles. */
  const loginWithGoogle = async (
    roleOverride?: PortalMode,
    onboardingOverrides?: Partial<UserAccount>
  ) => {
    return runWithAuthFlowLock(async () => {
      try {
        const result = await signInWithPopup(auth, new GoogleAuthProvider());
        const fbUser = result.user;
        const targetRole = roleOverride || portalMode;
        const userPath = `users/${fbUser.uid}`;
        const userRef = doc(db, 'users', fbUser.uid);

        let snap;
        try {
          snap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, userPath);
        }

        let account: UserAccount;
        if (snap.exists()) {
          const existing = snap.data() as Partial<UserAccount>;
          account = buildHonestNewAccount(fbUser, existing.role || targetRole, existing);
          account.aadhaarVerified = Boolean(existing.aadhaarVerified);
          account.verificationStatus =
            existing.verificationStatus || (account.aadhaarVerified ? 'verified' : 'unverified');
          account.rating = typeof existing.rating === 'number' ? existing.rating : 0;
          account.completedJobsCount =
            typeof existing.completedJobsCount === 'number' ? existing.completedJobsCount : 0;
          account.totalEarningsInr =
            typeof existing.totalEarningsInr === 'number' ? existing.totalEarningsInr : 0;
        } else {
          account = buildHonestNewAccount(fbUser, targetRole, onboardingOverrides);
          try {
            await setDoc(userRef, account);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, userPath);
          }
        }

        setIsDemoMode(false);
        setIsFirebaseAuthed(true);
        setCurrentUser(account);
        securityGuard.setCurrentUser(account);
        setPortalModeState(account.role);
        setSelectedCityState(account.locationCity || 'Mumbai');
        showToast(`Signed in with Google as ${account.name}!`, 'success');
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        const msg =
          code === 'auth/popup-closed-by-user' ||
          (err instanceof Error && err.message.includes('popup-closed'))
            ? 'Google sign-in popup was closed.'
            : code === 'auth/popup-blocked'
              ? 'Google sign-in popup was blocked by your browser. Please allow popups and try again.'
              : code === 'auth/unauthorized-domain'
                ? 'This domain is not authorized in Firebase Authentication settings.'
                : err instanceof Error && err.message.includes('Missing or insufficient permissions')
                  ? 'Signed in with Google, but Firestore denied saving your profile. Check Firestore security rules.'
                  : 'Google login failed or is unavailable.';
        showToast(msg, 'warning');
        throw new Error(msg);
      }
    });
  };

  /** Signs out cleanly and wipes all cached user/job/application/IndexedDB state. */
  const logoutUser = async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut network errors
    }
    setIsDemoMode(false);
    setIsFirebaseAuthed(false);
    setIsAdmin(false);
    setCurrentUser(null);
    securityGuard.setCurrentUser(null);
    setPortalModeState('worker');
    setApplications([]);
    setReviews([]);
    setNotifications([]);
    setRawJobs([]);
    setPinnedJobIds([]);
    setPriorSnapshots([]);
    setPendingSyncCount(0);
    setUserCoords(null);

    try {
      localStorage.removeItem('worklink_user');
      localStorage.removeItem('worklink_jobs');
      localStorage.removeItem('worklink_applications');
      localStorage.removeItem('worklink_pinned_shift_ids');
    } catch {
      // Ignore storage errors
    }
    await clearOfflineShiftCache();
    showToast('Signed out and cleared local session cache.', 'info');
  };

  /** Submits a non-sensitive demo verification request without altering immutable aadhaarVerified. */
  const submitVerificationRequest = async (refLabel: string) => {
    if (!currentUser) return;
    const cleanRef = securityGuard.sanitizeInput(refLabel).trim().slice(0, 80);
    if (!cleanRef) {
      showToast('Please enter a non-sensitive reference note or label.', 'warning');
      return;
    }

    const prevUser = currentUser;
    const nextUser: UserAccount = {
      ...currentUser,
      verificationStatus: 'pending_review',
      verificationRef: cleanRef,
    };

    setCurrentUser(nextUser);
    securityGuard.setCurrentUser(nextUser);

    if (!isDemoMode && auth.currentUser && auth.currentUser.uid === currentUser.uid) {
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          verificationStatus: 'pending_review',
          verificationRef: cleanRef,
        });
      } catch (err: unknown) {
        setCurrentUser(prevUser);
        securityGuard.setCurrentUser(prevUser);
        const msg =
          err instanceof Error ? err.message : 'Could not submit verification request.';
        showToast(msg, 'error');
        return;
      }
    }

    showToast('Verification request submitted (Demo — pending admin review).', 'info');
  };

  /** Syncs employer avatar across locally visible jobs posted by this user. */
  const syncEmployerJobsAvatar = (uid: string, avatarUrl: string) => {
    setRawJobs((prevJobs) =>
      prevJobs.map((j) =>
        j.employerId === uid || j.employer.id === uid
          ? { ...j, employer: { ...j.employer, avatar: avatarUrl } }
          : j
      )
    );
  };

  /** Updates editable profile fields (excluding immutable role/verification/ratings/counters). */
  const updateUserProfile = async (updatedFields: Partial<UserAccount>) => {
    if (!currentUser) return;

    const prevUser = currentUser;
    const nextAvatar =
      updatedFields.avatar !== undefined
        ? isValidAvatarSource(updatedFields.avatar)
          ? updatedFields.avatar.trim()
          : currentUser.avatar || DEFAULT_AVATAR_URL
        : currentUser.avatar;

    const cleanName = (
      updatedFields.name ? securityGuard.sanitizeInput(updatedFields.name) : currentUser.name
    )
      .trim()
      .slice(0, 100);

    if (cleanName.length < 2) {
      showToast('Full name must be at least 2 characters.', 'warning');
      return;
    }

    const updatedUser: UserAccount = {
      ...currentUser,
      name: cleanName,
      phone:
        updatedFields.phone !== undefined
          ? securityGuard.sanitizeInput(updatedFields.phone).slice(0, 30)
          : currentUser.phone,
      email:
        updatedFields.email !== undefined
          ? securityGuard.sanitizeInput(updatedFields.email).trim().slice(0, 150)
          : currentUser.email,
      locationCity:
        updatedFields.locationCity !== undefined
          ? securityGuard.sanitizeInput(updatedFields.locationCity).trim().slice(0, 60)
          : currentUser.locationCity,
      upiId:
        updatedFields.upiId !== undefined
          ? securityGuard.sanitizeInput(updatedFields.upiId).trim().slice(0, 80)
          : currentUser.upiId,
      avatar: nextAvatar,
      bio:
        updatedFields.bio !== undefined
          ? securityGuard.sanitizeInput(updatedFields.bio).slice(0, 1000)
          : currentUser.bio,
      skills: updatedFields.skills
        ? updatedFields.skills.map((s) => securityGuard.sanitizeInput(s).trim()).filter(Boolean).slice(0, 30)
        : currentUser.skills,
    };

    setCurrentUser(updatedUser);
    securityGuard.setCurrentUser(updatedUser);
    syncEmployerJobsAvatar(updatedUser.uid, updatedUser.avatar);

    if (!isDemoMode && auth.currentUser && auth.currentUser.uid === currentUser.uid) {
      const fbUser = auth.currentUser;
      const userPath = `users/${currentUser.uid}`;
      const userRef = doc(db, 'users', currentUser.uid);
      try {
        try {
          await updateDoc(userRef, {
            name: updatedUser.name,
            phone: updatedUser.phone,
            email: updatedUser.email,
            locationCity: updatedUser.locationCity,
            upiId: updatedUser.upiId,
            avatar: updatedUser.avatar,
            bio: updatedUser.bio ?? '',
            skills: updatedUser.skills ?? [],
          });
        } catch (err: unknown) {
          if ((err as { code?: string })?.code === 'not-found') {
            await setDoc(
              userRef,
              buildHonestNewAccount(fbUser, updatedUser.role, updatedUser)
            );
          } else {
            throw err;
          }
        }
      } catch (err: unknown) {
        setCurrentUser(prevUser);
        securityGuard.setCurrentUser(prevUser);
        syncEmployerJobsAvatar(prevUser.uid, prevUser.avatar);
        try {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        } catch {
          // Structured error logged
        }
        const msg = err instanceof Error ? err.message : 'Failed to save profile to Firestore.';
        showToast(msg, 'error');
        return;
      }
    }

    showToast('Profile details updated successfully!', 'success');
  };

  /** Targeted quick update specifically for changing the user's profile picture. */
  const updateProfileAvatar = async (avatarUrl: string) => {
    if (!currentUser) return;
    if (!isValidAvatarSource(avatarUrl)) {
      showToast('Please select a valid photo or HTTPS image URL.', 'warning');
      return;
    }

    const prevUser = currentUser;
    const cleanAvatar = avatarUrl.trim();
    const updatedUser: UserAccount = { ...currentUser, avatar: cleanAvatar };

    setCurrentUser(updatedUser);
    securityGuard.setCurrentUser(updatedUser);
    syncEmployerJobsAvatar(updatedUser.uid, cleanAvatar);

    if (!isDemoMode && auth.currentUser && auth.currentUser.uid === currentUser.uid) {
      const fbUser = auth.currentUser;
      const userPath = `users/${currentUser.uid}`;
      const userRef = doc(db, 'users', currentUser.uid);
      try {
        try {
          await updateDoc(userRef, { avatar: cleanAvatar });
        } catch (err: unknown) {
          if ((err as { code?: string })?.code === 'not-found') {
            await setDoc(
              userRef,
              buildHonestNewAccount(fbUser, updatedUser.role, updatedUser)
            );
          } else {
            throw err;
          }
        }
      } catch (err: unknown) {
        setCurrentUser(prevUser);
        securityGuard.setCurrentUser(prevUser);
        syncEmployerJobsAvatar(prevUser.uid, prevUser.avatar);
        try {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        } catch {
          // Structured error logged
        }
        const msg = err instanceof Error ? err.message : 'Failed to update profile photo.';
        showToast(msg, 'error');
        return;
      }
    }

    showToast('Profile photo updated!', 'success');
  };

  const triggerDetectLocation = () => {
    setPortalMode('worker');
    setDetectLocationNonce((n) => n + 1);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedRadius(10);
    setMinWageFilter(0);
    setMinRatingFilter(0);
    setSortBy('wage_desc');
    showToast('All job filters cleared.', 'info');
  };

  /** Replays queued offline shift mutations to Firestore with transaction safety & max retry cap. */
  const syncOfflineQueueNow = useCallback(async () => {
    if (!navigator.onLine || isDemoMode || !auth.currentUser) return;
    const queued = await getPendingSyncActions();
    if (queued.length === 0) {
      setPendingSyncCount(0);
      return;
    }

    let synced = 0;
    for (const action of queued) {
      const attempt = action.retryCount ?? 0;
      try {
        if (action.type === 'check_in') {
          await updateDoc(doc(db, 'applications', action.payload.appId), {
            status: action.payload.status,
            checkInTime: action.payload.checkInTime,
          });
        } else if (action.type === 'apply') {
          const appId = action.payload.application.id;
          const jobId = action.payload.jobId;
          await runTransaction(db, async (tx) => {
            const appRef = doc(db, 'applications', appId);
            const jobRef = doc(db, 'jobs', jobId);
            const existingApp = await tx.get(appRef);
            if (existingApp.exists()) {
              // Already synced/applied — remove cleanly without failing
              return;
            }
            const jobSnap = await tx.get(jobRef);
            if (!jobSnap.exists()) {
              throw new Error('Job listing no longer exists.');
            }
            const jobData = jobSnap.data() as Partial<JobListing>;
            const currentSpots = jobData.spotsFilled ?? 0;
            const totalSpots = jobData.spotsTotal ?? 1;
            if (jobData.status !== 'open' || currentSpots >= totalSpots) {
              throw new Error('Job is no longer open or is full.');
            }
            tx.set(appRef, action.payload.application);
            tx.update(jobRef, { spotsFilled: currentSpots + 1 });
          });
        } else if (action.type === 'rate_employer') {
          // Legacy queued ratings without mandatory proof images are cleared honestly
          console.info('Skipped legacy unverified offline rating queue entry:', action.id);
        }

        const remaining = await removeOfflineSyncAction(action.id);
        setPendingSyncCount(remaining.length);
        synced++;
      } catch (err) {
        const nextRetry = attempt + 1;
        if (nextRetry >= MAX_OFFLINE_RETRIES) {
          const remaining = await removeOfflineSyncAction(action.id);
          setPendingSyncCount(remaining.length);
          showToast(
            `Dropped offline action after ${MAX_OFFLINE_RETRIES} failed retries (${action.type.replace('_', ' ')}).`,
            'error'
          );
        } else {
          const nextQueue = await enqueueOfflineSyncAction({
            ...action,
            retryCount: nextRetry,
          });
          setPendingSyncCount(nextQueue.length);
          console.warn(`Offline sync retry ${nextRetry}/${MAX_OFFLINE_RETRIES}:`, action.id, err);
        }
      }
    }

    if (synced > 0) {
      showToast(`Synced ${synced} offline shift update${synced === 1 ? '' : 's'} to cloud.`, 'success');
    }
  }, [isDemoMode, showToast]);

  useEffect(() => {
    if (isOnline && isFirebaseAuthed && !isDemoMode) {
      void syncOfflineQueueNow();
    }
  }, [isOnline, isFirebaseAuthed, isDemoMode, syncOfflineQueueNow]);

  /** Pins or unpins a job listing in IndexedDB so workers can read full shift details offline. */
  const togglePinShiftOffline = (jobId: string) => {
    const isCurrentlyPinned = pinnedJobIds.includes(jobId);
    const nextPinned = isCurrentlyPinned
      ? pinnedJobIds.filter((id) => id !== jobId)
      : [...pinnedJobIds, jobId];
    setPinnedJobIds(nextPinned);
    savePinnedShiftIds(nextPinned);
    const targetJob = jobs.find((j) => j.id === jobId);
    showToast(
      isCurrentlyPinned
        ? `Removed "${targetJob?.title || 'Shift'}" from offline bookmarks.`
        : `Saved "${targetJob?.title || 'Shift'}" for offline viewing.`,
      'info'
    );
  };

  /**
   * Updates an application optimistically in React state and persists to Firestore,
   * rolling back on error. Queues check-ins offline when disconnected.
   */
  const patchApplication = async (
    appId: string,
    patch: Partial<WorkerApplication>
  ): Promise<boolean> => {
    const prevApplications = applications;
    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? { ...app, ...patch } : app))
    );

    if (isDemoMode) {
      return true;
    }

    if (!auth.currentUser) {
      setApplications(prevApplications);
      showToast('Please sign in to update applications.', 'warning');
      return false;
    }

    if (!navigator.onLine) {
      if (patch.status === 'shift_started' && patch.checkInTime) {
        const nextQueue = await enqueueOfflineSyncAction({
          id: `check_in-${appId}-${Date.now()}`,
          type: 'check_in',
          createdAt: new Date().toISOString(),
          retryCount: 0,
          payload: {
            appId,
            checkInTime: patch.checkInTime,
            status: 'shift_started',
          },
        });
        setPendingSyncCount(nextQueue.length);
        return true;
      }
      setApplications(prevApplications);
      showToast('You are offline. Reconnect to update this application.', 'warning');
      return false;
    }

    try {
      await updateDoc(doc(db, 'applications', appId), patch);
      return true;
    } catch (error: unknown) {
      setApplications(prevApplications);
      const msg = error instanceof Error ? error.message : 'Failed to update application.';
      showToast(`Action failed: ${msg}`, 'error');
      return false;
    }
  };

  /** Submits an atomic worker application via Firestore runTransaction (`${jobId}_${uid}`). */
  const applyToJob = async (jobId: string) => {
    if (!currentUser?.uid) {
      showToast('Please sign in as a worker before applying.', 'warning');
      return;
    }

    const targetJob = jobs.find((j) => j.id === jobId);
    if (!targetJob) return;

    if (targetJob.status !== 'open' || targetJob.spotsFilled >= targetJob.spotsTotal) {
      showToast('Sorry, all worker spots for this shift have been filled.', 'warning');
      return;
    }

    const alreadyApplied = applications.some(
      (a) =>
        a.jobId === jobId &&
        a.workerUid === currentUser.uid &&
        a.status !== 'cancelled'
    );
    if (alreadyApplied) {
      showToast('You have already applied for this job shift!', 'info');
      return;
    }

    const prevApplications = applications;
    const prevJobs = rawJobs;

    try {
      const newApp = applicationService.prepareApplication(targetJob, currentUser, workerProfile);

      // Optimistic update
      setApplications((prev) => [newApp, ...prev.filter((a) => a.id !== newApp.id)]);
      setRawJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, spotsFilled: j.spotsFilled + 1 } : j))
      );

      if (isDemoMode) {
        showToast(
          `Demo apply submitted for "${targetJob.title}" (local only — not saved to cloud).`,
          'success'
        );
        return;
      }

      if (!auth.currentUser) {
        throw new Error('Authentication required: sign in with Firebase to apply.');
      }

      if (!navigator.onLine) {
        const nextQueue = await enqueueOfflineSyncAction({
          id: `apply-${newApp.id}`,
          type: 'apply',
          createdAt: new Date().toISOString(),
          retryCount: 0,
          payload: {
            application: newApp,
            jobId,
          },
        });
        setPendingSyncCount(nextQueue.length);
        showToast(
          `Saved "${targetJob.title}" offline! Will submit transaction when back online.`,
          'info'
        );
        return;
      }

      await runTransaction(db, async (tx) => {
        const appRef = doc(db, 'applications', newApp.id);
        const jobRef = doc(db, 'jobs', jobId);

        const existingAppSnap = await tx.get(appRef);
        if (existingAppSnap.exists()) {
          throw new Error('You have already applied for this job shift!');
        }

        const jobSnap = await tx.get(jobRef);
        if (!jobSnap.exists()) {
          throw new Error('Job listing is no longer available.');
        }

        const jobData = jobSnap.data() as Partial<JobListing>;
        const spotsFilled = typeof jobData.spotsFilled === 'number' ? jobData.spotsFilled : 0;
        const spotsTotal = typeof jobData.spotsTotal === 'number' ? jobData.spotsTotal : 1;

        if (jobData.status !== 'open' || spotsFilled >= spotsTotal) {
          throw new Error('Sorry, all worker spots for this shift were just filled.');
        }

        tx.set(appRef, newApp);
        tx.update(jobRef, { spotsFilled: spotsFilled + 1 });
      });

      showToast(
        `Applied to "${targetJob.title}"! Track status under My Shifts.`,
        'success'
      );
    } catch (err: unknown) {
      setApplications(prevApplications);
      setRawJobs(prevJobs);
      const msg = err instanceof Error ? err.message : 'Application failed';
      showToast(msg, 'error');
    }
  };

  /** Worker cancels their pending or approved application. */
  const cancelApplication = async (appId: string) => {
    const app = applications.find((a) => a.id === appId);
    if (!app || (app.status !== 'pending' && app.status !== 'approved')) {
      showToast('Only pending or approved applications can be cancelled.', 'warning');
      return;
    }
    const ok = await patchApplication(appId, { status: 'cancelled' });
    if (ok) {
      showToast(`Cancelled application for "${app.jobTitle}".`, 'info');
    }
  };

  /** Validates employer role, publishes a new job to Firestore, and rolls back if write fails. */
  const postNewJob = async (jobData: NewJobInput): Promise<boolean> => {
    const prevJobs = rawJobs;
    try {
      const newJob = jobService.prepareJob(jobData, currentUser);
      setRawJobs((prev) => [newJob, ...prev]);

      if (!isDemoMode) {
        if (!auth.currentUser) {
          throw new Error('Please sign in as an employer to publish jobs.');
        }
        await setDoc(doc(db, 'jobs', newJob.id), newJob);
      }

      showToast(
        isDemoMode
          ? `Demo job "${newJob.title}" added locally (not saved to cloud).`
          : `New job posting "${newJob.title}" is live for nearby workers!`,
        'success'
      );
      return true;
    } catch (err: unknown) {
      setRawJobs(prevJobs);
      const msg = err instanceof Error ? err.message : 'Failed to post job';
      showToast(msg, 'error');
      return false;
    }
  };

  /** Employer action: updates an existing job listing owned by the signed-in employer. */
  const updateEmployerJob = async (
    jobId: string,
    updates: Partial<NewJobInput> & { status?: JobListing['status'] }
  ): Promise<boolean> => {
    const existing = rawJobs.find((j) => j.id === jobId);
    if (!existing) {
      showToast('Job listing not found.', 'error');
      return false;
    }
    const prevJobs = rawJobs;
    try {
      const patch = jobService.prepareJobUpdate(existing, updates, currentUser);
      setRawJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, ...patch } : j))
      );

      if (!isDemoMode) {
        if (!auth.currentUser) {
          throw new Error('Authentication required to update a job.');
        }
        await updateDoc(doc(db, 'jobs', jobId), patch);
      }

      showToast(`Updated shift "${patch.title || existing.title}"!`, 'success');
      return true;
    } catch (err: unknown) {
      setRawJobs(prevJobs);
      showToast(err instanceof Error ? err.message : 'Failed to update job.', 'error');
      return false;
    }
  };

  /** Employer/Admin action: deletes an unfilled job listing cleanly from Firestore. */
  const deleteEmployerJob = async (jobId: string): Promise<boolean> => {
    const existing = rawJobs.find((j) => j.id === jobId);
    if (!existing) {
      showToast('Job listing not found.', 'error');
      return false;
    }
    if (!isAdmin && existing.employerId !== currentUser?.uid) {
      showToast('Only the job owner or admin can delete this shift.', 'error');
      return false;
    }
    if (!isAdmin && existing.spotsFilled > 0) {
      showToast(
        'Cannot delete a shift that already has active applicants. Cancel or edit the shift instead.',
        'warning'
      );
      return false;
    }

    const prevJobs = rawJobs;
    setRawJobs((prev) => prev.filter((j) => j.id !== jobId));

    if (!isDemoMode) {
      if (!auth.currentUser) {
        setRawJobs(prevJobs);
        showToast('Authentication required to delete a job.', 'warning');
        return false;
      }
      try {
        await deleteDoc(doc(db, 'jobs', jobId));
      } catch (err: unknown) {
        setRawJobs(prevJobs);
        showToast(err instanceof Error ? err.message : 'Failed to delete job.', 'error');
        return false;
      }
    }

    showToast(`Deleted "${existing.title}".`, 'info');
    return true;
  };

  /** Employer action: approves a pending worker application for the shift. */
  const approveWorkerApplication = async (appId: string) => {
    const app = applications.find((a) => a.id === appId);
    const ok = await patchApplication(appId, { status: 'approved' });
    if (ok) {
      showToast('Worker approved for shift!', 'success');
      if (!isDemoMode && currentUser?.uid && app) {
        void persistNotificationToFirestore({
          recipientUid: app.workerUid,
          senderUid: currentUser.uid,
          type: 'application_update',
          title: 'Shift Application Approved',
          body: `${app.employerName} approved you for "${app.jobTitle}". Check in when you arrive on site.`,
          relatedId: app.id,
        });
      }
    }
  };

  /** Employer action: declines a pending or approved worker application for the shift. */
  const rejectWorkerApplication = async (appId: string): Promise<boolean> => {
    const app = applications.find((a) => a.id === appId);
    if (!app || (app.status !== 'pending' && app.status !== 'approved')) {
      showToast('Only pending or approved applications can be declined.', 'warning');
      return false;
    }
    const ok = await patchApplication(appId, { status: 'rejected' });
    if (ok) {
      showToast(`Declined application from ${app.workerName}.`, 'info');
      if (!isDemoMode && currentUser?.uid) {
        void persistNotificationToFirestore({
          recipientUid: app.workerUid,
          senderUid: currentUser.uid,
          type: 'application_update',
          title: 'Application Update',
          body: `Your application for "${app.jobTitle}" was not selected by ${app.employerName}.`,
          relatedId: app.id,
        });
      }
    }
    return ok;
  };

  /** Worker action: records check-in time when arriving at the job site. */
  const startShiftCheckIn = async (appId: string) => {
    const app = applications.find((a) => a.id === appId);
    const checkInTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const ok = await patchApplication(appId, { status: 'shift_started', checkInTime });
    if (!ok) return;
    if (!navigator.onLine) {
      showToast(
        `Shift Check-In recorded at ${checkInTime} offline & queued to sync when online.`,
        'info'
      );
    } else {
      showToast(`Shift Check-In verified at ${checkInTime}. Have a safe working shift!`, 'success');
      if (!isDemoMode && currentUser?.uid && app) {
        void persistNotificationToFirestore({
          recipientUid: app.employerId,
          senderUid: currentUser.uid,
          type: 'shift_checkin',
          title: 'Worker Checked In',
          body: `${app.workerName} checked in for "${app.jobTitle}" at ${checkInTime}.`,
          relatedId: app.id,
        });
      }
    }
  };

  /** Employer action: completes shift and marks demo payout release (reviews require separate proof image upload). */
  const completeWorkerShift = async (appId: string): Promise<boolean> => {
    const app = applications.find((a) => a.id === appId);
    if (!app) return false;

    const checkOutTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const ok = await patchApplication(appId, {
      status: 'shift_completed',
      checkOutTime,
      payoutStatus: 'released_demo',
      payoutReleasedAt: new Date().toISOString(),
    });

    if (ok) {
      showToast(
        `Shift completed! ₹${app.amountEarnedInr ?? 0} demo payout marked released. You can now submit a proof-verified review.`,
        'success'
      );
      if (!isDemoMode && currentUser?.uid) {
        void persistNotificationToFirestore({
          recipientUid: app.workerUid,
          senderUid: currentUser.uid,
          type: 'shift_completed',
          title: 'Shift Completed & Payout Released (Demo)',
          body: `"${app.jobTitle}" was marked completed by ${app.employerName}. Upload shift proof to rate this employer.`,
          relatedId: app.id,
        });
      }
    }
    return ok;
  };

  /** Submits a mandatory proof-image review (1-5 Storage photos) queued for Admin verification. */
  const submitProofReview = async (
    appId: string,
    rating: number,
    comment: string,
    proofImages: ProofImageMeta[]
  ): Promise<ProofReview> => {
    if (isDemoMode || !auth.currentUser || !currentUser) {
      throw new Error(
        'Sign in with Firebase Auth to upload proof photos and submit verified reviews.'
      );
    }
    const app = applications.find((a) => a.id === appId);
    if (!app) {
      throw new Error('Completed shift application not found.');
    }

    const saved = await submitProofReviewToCloud({
      application: app,
      reviewer: currentUser,
      rating,
      comment,
      proofImages,
    });

    setReviews((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    showToast(
      'Proof review submitted! Rating will appear publicly once verified by an Admin.',
      'success'
    );

    void persistNotificationToFirestore({
      recipientUid: saved.revieweeUid,
      senderUid: currentUser.uid,
      type: 'review_submitted',
      title: 'New Proof-Backed Review Submitted',
      body: `${currentUser.name} submitted a ${saved.rating}★ review with ${saved.proofImages.length} proof photo(s) for "${saved.jobTitle}" (pending admin verification).`,
      relatedId: saved.id,
    });

    return saved;
  };

  /** Admin action: approves or rejects a proof-image review with audit metadata and notifications. */
  const moderateProofReview = async (
    review: ProofReview,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ) => {
    if (!isAdmin || !currentUser || !auth.currentUser) {
      throw new Error('Admin verification access required.');
    }
    const stamp = await moderateProofReviewInCloud({
      review,
      adminUid: currentUser.uid,
      decision,
      rejectionReason,
    });

    setReviews((prev) =>
      prev.map((r) =>
        r.id === review.id
          ? {
              ...r,
              verificationStatus: stamp.verificationStatus,
              moderatedBy: stamp.moderatedBy,
              moderatedAt: stamp.moderatedAt,
              rejectionReason: stamp.rejectionReason,
              updatedAt: stamp.moderatedAt,
            }
          : r
      )
    );

    void persistNotificationToFirestore({
      recipientUid: review.reviewerUid,
      senderUid: currentUser.uid,
      type: decision === 'approved' ? 'review_approved' : 'review_rejected',
      title:
        decision === 'approved'
          ? 'Proof Review Verified & Published'
          : 'Proof Review Rejected by Admin',
      body:
        decision === 'approved'
          ? `Your ${review.rating}★ review for "${review.jobTitle}" passed proof verification and now counts toward public ratings.`
          : `Your review proof for "${review.jobTitle}" was rejected: ${stamp.rejectionReason || rejectionReason}`,
      relatedId: review.id,
    });

    if (decision === 'approved') {
      void persistNotificationToFirestore({
        recipientUid: review.revieweeUid,
        senderUid: currentUser.uid,
        type: 'review_approved',
        title: 'New Verified Rating Received',
        body: `You received a verified ${review.rating}★ rating on "${review.jobTitle}".`,
        relatedId: review.id,
      });
    }

    showToast(
      decision === 'approved'
        ? 'Proof review approved and added to verified ratings.'
        : 'Proof review rejected with reason logged.',
      decision === 'approved' ? 'success' : 'info'
    );
  };

  /** Admin action: lists pending user verification requests from Firestore. */
  const fetchPendingVerificationUsers = async (): Promise<UserAccount[]> => {
    if (!isAdmin || isDemoMode || !auth.currentUser) return [];
    const snap = await getDocs(
      query(collection(db, 'users'), where('verificationStatus', '==', 'pending_review'))
    );
    return snap.docs.map((d) => d.data() as UserAccount);
  };

  /** Admin action: approves or declines a user's pending demo verification request. */
  const moderateUserVerification = async (userUid: string, approve: boolean) => {
    if (!isAdmin || isDemoMode || !auth.currentUser || !currentUser) {
      throw new Error('Admin verification access required.');
    }
    await updateDoc(doc(db, 'users', userUid), {
      aadhaarVerified: approve,
      verificationStatus: approve ? 'verified' : 'unverified',
    });
    void persistNotificationToFirestore({
      recipientUid: userUid,
      senderUid: currentUser.uid,
      type: 'system',
      title: approve ? 'Account Verification Approved' : 'Verification Request Reset',
      body: approve
        ? 'Your WorkLink verification badge is now active.'
        : 'Your verification request needs a clearer reference note. Please resubmit.',
      relatedId: userUid,
    });
    showToast(
      approve ? 'User verification badge approved.' : 'User verification request reset.',
      'success'
    );
  };

  const markNotificationRead = async (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    if (!isDemoMode && auth.currentUser) {
      await markNotificationReadInFirestore(notifId).catch(() => {});
    }
  };

  const markAllNotificationsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!isDemoMode && auth.currentUser) {
      await markAllNotificationsReadInFirestore(unreadIds).catch(() => {});
    }
  };

  // Expose helper to align worker default city coordinates cleanly when GPS isn't active
  const fallbackCityCenter = useMemo(
    () => getDefaultCityCoords(selectedCity),
    [selectedCity]
  );
  void fallbackCityCenter;

  return (
    <WorkLinkContext.Provider
      value={{
        isAppLoading,
        isDemoMode,
        isAdmin,
        portalMode,
        setPortalMode,
        darkMode,
        toggleDarkMode,
        currentUser,
        enterDemoMode,
        loginWithGoogle,
        submitVerificationRequest,
        updateUserProfile,
        updateProfileAvatar,
        logoutUser,
        selectedCategory,
        setSelectedCategory,
        selectedRadius,
        setSelectedRadius,
        minWageFilter,
        setMinWageFilter,
        minRatingFilter,
        setMinRatingFilter,
        sortBy,
        setSortBy,
        searchQuery,
        setSearchQuery,
        viewMode,
        setViewMode,
        selectedCity,
        setSelectedCity,
        userCoords,
        setUserCoords,
        detectLocationNonce,
        triggerDetectLocation,
        clearFilters,
        jobs,
        applications,
        reviews,
        notifications,
        unreadNotificationCount,
        workerProfile,
        applyToJob,
        cancelApplication,
        postNewJob,
        updateEmployerJob,
        deleteEmployerJob,
        startShiftCheckIn,
        approveWorkerApplication,
        rejectWorkerApplication,
        completeWorkerShift,
        submitProofReview,
        moderateProofReview,
        fetchPendingVerificationUsers,
        moderateUserVerification,
        markNotificationRead,
        markAllNotificationsRead,
        toasts,
        showToast,
        dismissToast,
        isOnline,
        savedShifts,
        pinnedJobIds,
        pendingSyncCount,
        lastCachedAt,
        togglePinShiftOffline,
        syncOfflineQueueNow,
      }}
    >
      {children}
    </WorkLinkContext.Provider>
  );
};

/** Custom hook for consuming WorkLinkContext safely inside child components. */
export const useWorkLink = (): WorkLinkContextType => {
  const context = useContext(WorkLinkContext);
  if (!context) {
    throw new Error('useWorkLink must be used within a WorkLinkProvider');
  }
  return context;
};
