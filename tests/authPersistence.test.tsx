/**
 * @file tests/authPersistence.test.tsx
 * @description Integration tests verifying race-free passwordless Firebase Google Sign-In <->
 * Firestore user profile persistence, onboarding overrides, portal switching, and session reload.
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act, waitFor } from '@testing-library/react';
import { WorkLinkProvider, useWorkLink } from '../src/context/WorkLinkContext';

type FakeUser = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  phoneNumber: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
};

const firestoreStore = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const authState = vi.hoisted(() => ({
  currentUser: null as FakeUser | null,
  listeners: new Set<(u: FakeUser | null) => void>(),
}));

vi.mock('../src/lib/firebase', () => ({
  db: { __mockDb: true },
  storage: {},
  testFirestoreConnection: vi.fn().mockResolvedValue(undefined),
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write',
  },
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err instanceof Error ? err : new Error(String(err));
  }),
  auth: {
    get currentUser() {
      return authState.currentUser;
    },
    authStateReady: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {},
  onAuthStateChanged: vi.fn((_auth, cb: (u: FakeUser | null) => void) => {
    authState.listeners.add(cb);
    Promise.resolve().then(() => cb(authState.currentUser));
    return () => authState.listeners.delete(cb);
  }),
  authStateReady: vi.fn().mockResolvedValue(undefined),
  signInWithPopup: vi.fn(async () => {
    const user: FakeUser = {
      uid: 'uid_google_emp',
      email: 'a@gmail.com',
      emailVerified: true,
      displayName: 'A', // Short 1-char name to test Firestore minLength >= 2 guard
      phoneNumber: null,
      photoURL: null,
      isAnonymous: false,
    };
    authState.currentUser = user;
    // Emit synchronously BEFORE getDoc/setDoc finish to ensure lock prevents race condition
    authState.listeners.forEach((cb) => cb(user));
    return { user };
  }),
  signOut: vi.fn(async () => {
    authState.currentUser = null;
    authState.listeners.forEach((cb) => cb(null));
  }),
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((_db, ...segments: string[]) => ({
    path: segments.join('/'),
    id: segments[segments.length - 1],
  })),
  collection: vi.fn((_db, name: string) => ({ path: name })),
  query: vi.fn((ref) => ref),
  where: vi.fn(() => ({})),
  getDoc: vi.fn(async (ref: { path: string }) => {
    const data = firestoreStore.get(ref.path);
    return {
      exists: () => Boolean(data),
      data: () => data,
    };
  }),
  getDocs: vi.fn(async () => ({ docs: [] })),
  setDoc: vi.fn(async (ref: { path: string }, data: Record<string, unknown>) => {
    firestoreStore.set(ref.path, { ...data });
  }),
  updateDoc: vi.fn(async (ref: { path: string }, updates: Record<string, unknown>) => {
    const existing = firestoreStore.get(ref.path);
    if (!existing) {
      const err = new Error('Document not found') as Error & { code?: string };
      err.code = 'not-found';
      throw err;
    }
    firestoreStore.set(ref.path, { ...existing, ...updates });
  }),
  deleteDoc: vi.fn(async (ref: { path: string }) => {
    firestoreStore.delete(ref.path);
  }),
  onSnapshot: vi.fn(() => () => {}),
  runTransaction: vi.fn(async () => {}),
}));

vi.mock('../src/lib/offlineShiftCache', () => ({
  buildSavedShiftSnapshots: vi.fn(() => []),
  clearOfflineShiftCache: vi.fn().mockResolvedValue(undefined),
  enqueueOfflineSyncAction: vi.fn().mockResolvedValue([]),
  getLastCachedTimestamp: vi.fn(() => null),
  getPendingSyncActions: vi.fn().mockResolvedValue([]),
  getPinnedShiftIds: vi.fn(() => []),
  getSavedShiftsFromCache: vi.fn().mockResolvedValue([]),
  removeOfflineSyncAction: vi.fn().mockResolvedValue([]),
  savePinnedShiftIds: vi.fn(),
  saveShiftsToCache: vi.fn().mockResolvedValue(undefined),
}));

let latestCtx: ReturnType<typeof useWorkLink> | null = null;
const Harness: React.FC = () => {
  latestCtx = useWorkLink();
  return null;
};

describe('Passwordless Google Auth & Firestore Profile Persistence', () => {
  beforeEach(() => {
    firestoreStore.clear();
    authState.currentUser = null;
    authState.listeners.clear();
    latestCtx = null;
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('saves selected Employer role, onboarding defaults, and >=2-char name during Google Sign-In without race overwrites', async () => {
    render(
      <WorkLinkProvider>
        <Harness />
      </WorkLinkProvider>
    );

    await waitFor(() => expect(latestCtx?.isAppLoading).toBe(false));

    await act(async () => {
      await latestCtx!.loginWithGoogle('employer', {
        locationCity: 'Pune',
        skills: ['Apex Builders'],
      });
    });

    const saved = firestoreStore.get('users/uid_google_emp');
    expect(saved).toBeDefined();
    expect(saved?.role).toBe('employer');
    expect(saved?.locationCity).toBe('Pune');
    expect(saved?.skills).toEqual(['Apex Builders']);
    expect(typeof saved?.name).toBe('string');
    expect((saved?.name as string).length).toBeGreaterThanOrEqual(2);

    expect(latestCtx?.currentUser?.role).toBe('employer');
    expect(latestCtx?.portalMode).toBe('employer');
    expect(latestCtx?.selectedCity).toBe('Pune');
  });

  it('restores saved profile and role across reload when Firebase Auth persists the user', async () => {
    firestoreStore.set('users/uid_reg_123', {
      uid: 'uid_reg_123',
      name: 'Rajesh Sharma',
      email: 'rajesh@builders.in',
      phone: '+91 9876543210',
      role: 'employer',
      aadhaarVerified: false,
      verificationStatus: 'unverified',
      upiId: 'rajesh@okicici',
      locationCity: 'Bengaluru',
      rating: 0,
      completedJobsCount: 0,
      totalEarningsInr: 0,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      skills: ['Apex Builders'],
      bio: 'Commercial site contractor',
    });

    authState.currentUser = {
      uid: 'uid_reg_123',
      email: 'rajesh@builders.in',
      emailVerified: true,
      displayName: 'Rajesh Sharma',
      phoneNumber: null,
      photoURL: null,
      isAnonymous: false,
    };

    render(
      <WorkLinkProvider>
        <Harness />
      </WorkLinkProvider>
    );

    await waitFor(() => expect(latestCtx?.currentUser?.uid).toBe('uid_reg_123'));
    expect(latestCtx?.currentUser?.role).toBe('employer');
    expect(latestCtx?.currentUser?.locationCity).toBe('Bengaluru');
    expect(latestCtx?.portalMode).toBe('employer');
  });
});
