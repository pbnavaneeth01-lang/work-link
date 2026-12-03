import type {
  JobListing,
  PayType,
  PayoutSchedule,
  WorkerApplication,
  WorkerApplicationStatus,
} from '../types';

const DB_NAME = 'worklink_offline_db';
const DB_VERSION = 1;
const SHIFTS_STORE = 'saved_shifts';
const SYNC_QUEUE_STORE = 'offline_sync_queue';

const LS_SHIFTS_KEY = 'worklink_idb_fallback_shifts';
const LS_PINNED_KEY = 'worklink_pinned_shift_ids';
const LS_QUEUE_KEY = 'worklink_idb_fallback_queue';
const LS_LAST_CACHED_KEY = 'worklink_last_cached_at';

export interface SavedShiftSnapshot {
  id: string; // matches jobId
  jobId: string;
  applicationId?: string;
  title: string;
  category: string;
  description: string;
  address: string;
  neighborhood: string;
  city: string;
  distanceKm?: number;
  coordinates: { x: number; y: number; lat?: number; lng?: number };
  payRateInr: number;
  payType: PayType;
  payoutSchedule: PayoutSchedule;
  startTime: string;
  duration: string;
  requiredGear: string[];
  employerName: string;
  employerCompany: string;
  employerRating: number;
  employerVerified: boolean;
  applicationStatus?: WorkerApplicationStatus;
  checkInTime?: string;
  checkOutTime?: string;
  appliedAt?: string;
  amountEarnedInr?: number;
  isPinned: boolean;
  savedOfflineAt: string;
}

export type OfflineSyncAction =
  | {
      id: string;
      type: 'check_in';
      createdAt: string;
      retryCount?: number;
      payload: {
        appId: string;
        checkInTime: string;
        status: 'shift_started';
      };
    }
  | {
      id: string;
      type: 'apply';
      createdAt: string;
      retryCount?: number;
      payload: {
        application: WorkerApplication;
        jobId: string;
      };
    }
  | {
      id: string;
      type: 'rate_employer';
      createdAt: string;
      retryCount?: number;
      payload: {
        appId: string;
        rating: number;
        comment: string;
      };
    };

function openOfflineDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SHIFTS_STORE)) {
          db.createObjectStore(SHIFTS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(SYNC_QUEUE_STORE)) {
          db.createObjectStore(SYNC_QUEUE_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getPinnedShiftIds(): string[] {
  return readLS<string[]>(LS_PINNED_KEY, []);
}

export function savePinnedShiftIds(ids: string[]): void {
  writeLS(LS_PINNED_KEY, ids);
}

export function getLastCachedTimestamp(): string | null {
  try {
    return localStorage.getItem(LS_LAST_CACHED_KEY);
  } catch {
    return null;
  }
}

export function setLastCachedTimestamp(iso: string): void {
  try {
    localStorage.setItem(LS_LAST_CACHED_KEY, iso);
  } catch {
    // Ignore
  }
}

export async function getSavedShiftsFromCache(): Promise<SavedShiftSnapshot[]> {
  const db = await openOfflineDB();
  if (!db) {
    return readLS<SavedShiftSnapshot[]>(LS_SHIFTS_KEY, []);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SHIFTS_STORE, 'readonly');
      const store = tx.objectStore(SHIFTS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SavedShiftSnapshot[]) || [];
        resolve(rows.length > 0 ? rows : readLS<SavedShiftSnapshot[]>(LS_SHIFTS_KEY, []));
      };
      req.onerror = () => resolve(readLS<SavedShiftSnapshot[]>(LS_SHIFTS_KEY, []));
    } catch {
      resolve(readLS<SavedShiftSnapshot[]>(LS_SHIFTS_KEY, []));
    }
  });
}

export async function saveShiftsToCache(snapshots: SavedShiftSnapshot[]): Promise<void> {
  writeLS(LS_SHIFTS_KEY, snapshots);
  const nowIso = new Date().toISOString();
  setLastCachedTimestamp(nowIso);

  const db = await openOfflineDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SHIFTS_STORE, 'readwrite');
      const store = tx.objectStore(SHIFTS_STORE);
      store.clear();
      for (const snap of snapshots) {
        store.put(snap);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getPendingSyncActions(): Promise<OfflineSyncAction[]> {
  const db = await openOfflineDB();
  if (!db) {
    return readLS<OfflineSyncAction[]>(LS_QUEUE_KEY, []);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SYNC_QUEUE_STORE, 'readonly');
      const store = tx.objectStore(SYNC_QUEUE_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as OfflineSyncAction[]) || [];
        resolve(items);
      };
      req.onerror = () => resolve(readLS<OfflineSyncAction[]>(LS_QUEUE_KEY, []));
    } catch {
      resolve(readLS<OfflineSyncAction[]>(LS_QUEUE_KEY, []));
    }
  });
}

export async function enqueueOfflineSyncAction(
  action: OfflineSyncAction
): Promise<OfflineSyncAction[]> {
  const current = await getPendingSyncActions();
  const next = [...current.filter((item) => item.id !== action.id), action];
  writeLS(LS_QUEUE_KEY, next);

  const db = await openOfflineDB();
  if (!db) return next;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SYNC_QUEUE_STORE, 'readwrite');
      const store = tx.objectStore(SYNC_QUEUE_STORE);
      store.put(action);
      tx.oncomplete = () => resolve(next);
      tx.onerror = () => resolve(next);
    } catch {
      resolve(next);
    }
  });
}

export async function removeOfflineSyncAction(actionId: string): Promise<OfflineSyncAction[]> {
  const current = await getPendingSyncActions();
  const next = current.filter((item) => item.id !== actionId);
  writeLS(LS_QUEUE_KEY, next);

  const db = await openOfflineDB();
  if (!db) return next;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SYNC_QUEUE_STORE, 'readwrite');
      const store = tx.objectStore(SYNC_QUEUE_STORE);
      store.delete(actionId);
      tx.oncomplete = () => resolve(next);
      tx.onerror = () => resolve(next);
    } catch {
      resolve(next);
    }
  });
}

/** Wipes all persisted offline shift snapshots, pinned shift IDs, and pending sync actions on sign-out. */
export async function clearOfflineShiftCache(): Promise<void> {
  try {
    localStorage.removeItem(LS_SHIFTS_KEY);
    localStorage.removeItem(LS_PINNED_KEY);
    localStorage.removeItem(LS_QUEUE_KEY);
    localStorage.removeItem(LS_LAST_CACHED_KEY);
  } catch {
    // Ignore storage removal errors
  }

  const db = await openOfflineDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction([SHIFTS_STORE, SYNC_QUEUE_STORE], 'readwrite');
      tx.objectStore(SHIFTS_STORE).clear();
      tx.objectStore(SYNC_QUEUE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Merges live Jobs, WorkerApplications, pinned shift IDs, and prior cached snapshots
 * into rich SavedShiftSnapshot entries so complete site/pay/gear details stay accessible offline.
 */
export function buildSavedShiftSnapshots(
  jobs: JobListing[],
  applications: WorkerApplication[],
  pinnedIds: string[],
  existingSnapshots: SavedShiftSnapshot[] = []
): SavedShiftSnapshot[] {
  const nowIso = new Date().toISOString();
  const jobsById = new Map<string, JobListing>();
  for (const job of jobs) {
    jobsById.set(job.id, job);
  }

  const existingById = new Map<string, SavedShiftSnapshot>();
  for (const snap of existingSnapshots) {
    existingById.set(snap.jobId, snap);
  }

  const resultByJobId = new Map<string, SavedShiftSnapshot>();

  // 1. Worker applications automatically stay cached offline
  for (const app of applications) {
    const job = jobsById.get(app.jobId);
    const prior = existingById.get(app.jobId);
    const isPinned = pinnedIds.includes(app.jobId);

    const snapshot: SavedShiftSnapshot = {
      id: app.jobId,
      jobId: app.jobId,
      applicationId: app.id,
      title: job?.title || app.jobTitle || prior?.title || 'Saved Work Shift',
      category: job?.category || prior?.category || 'General',
      description: job?.description || prior?.description || '',
      address:
        job?.address ||
        prior?.address ||
        (job?.neighborhood ? `${job.neighborhood}, ${job.city}` : 'Site Address'),
      neighborhood: job?.neighborhood || prior?.neighborhood || 'Local Area',
      city: job?.city || prior?.city || 'Mumbai',
      distanceKm: job?.distanceKm ?? prior?.distanceKm,
      coordinates: job?.coordinates || prior?.coordinates || { x: 50, y: 50 },
      payRateInr: job?.payRateInr ?? app.amountEarnedInr ?? prior?.payRateInr ?? 0,
      payType: job?.payType || prior?.payType || 'daily',
      payoutSchedule: job?.payoutSchedule || prior?.payoutSchedule || 'Instant UPI (GPay/PhonePe)',
      startTime: job?.startTime || prior?.startTime || 'Scheduled',
      duration: job?.duration || prior?.duration || '8 Hours',
      requiredGear: job?.requiredGear || prior?.requiredGear || [],
      employerName: job?.employer?.name || app.employerName || prior?.employerName || 'Employer',
      employerCompany:
        job?.employer?.companyName || app.employerName || prior?.employerCompany || 'Employer',
      employerRating: job?.employer?.rating ?? prior?.employerRating ?? 0,
      employerVerified: job?.employer?.verifiedStatus ?? prior?.employerVerified ?? false,
      applicationStatus: app.status,
      checkInTime: app.checkInTime,
      checkOutTime: app.checkOutTime,
      appliedAt: app.appliedAt,
      amountEarnedInr: app.amountEarnedInr ?? job?.payRateInr,
      isPinned,
      savedOfflineAt: prior?.savedOfflineAt || nowIso,
    };

    resultByJobId.set(app.jobId, snapshot);
  }

  // 2. Explicitly pinned shifts saved before applying
  for (const jobId of pinnedIds) {
    if (resultByJobId.has(jobId)) continue;
    const job = jobsById.get(jobId);
    const prior = existingById.get(jobId);
    if (!job && !prior) continue;

    resultByJobId.set(jobId, {
      id: jobId,
      jobId,
      title: job?.title || prior?.title || 'Saved Shift',
      category: job?.category || prior?.category || 'General',
      description: job?.description || prior?.description || '',
      address: job?.address || prior?.address || 'Site Address',
      neighborhood: job?.neighborhood || prior?.neighborhood || 'Local Area',
      city: job?.city || prior?.city || 'Mumbai',
      distanceKm: job?.distanceKm ?? prior?.distanceKm,
      coordinates: job?.coordinates || prior?.coordinates || { x: 50, y: 50 },
      payRateInr: job?.payRateInr ?? prior?.payRateInr ?? 0,
      payType: job?.payType || prior?.payType || 'daily',
      payoutSchedule: job?.payoutSchedule || prior?.payoutSchedule || 'Instant UPI (GPay/PhonePe)',
      startTime: job?.startTime || prior?.startTime || 'Scheduled',
      duration: job?.duration || prior?.duration || '8 Hours',
      requiredGear: job?.requiredGear || prior?.requiredGear || [],
      employerName: job?.employer?.name || prior?.employerName || 'Employer',
      employerCompany: job?.employer?.companyName || prior?.employerCompany || 'Employer',
      employerRating: job?.employer?.rating ?? prior?.employerRating ?? 0,
      employerVerified: job?.employer?.verifiedStatus ?? prior?.employerVerified ?? false,
      isPinned: true,
      savedOfflineAt: prior?.savedOfflineAt || nowIso,
    });
  }

  return Array.from(resultByJobId.values());
}
