/**
 * @file firebase.ts
 * @description Initializes the Firebase App, Firestore database, and Auth service.
 * Also provides standardized permission/connection error diagnostics and user-scoped helpers.
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  collection,
  getDocs,
  setDoc,
  query,
  orderBy,
  limit,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize the single Firebase app instance using the provisioned applet config
const app = initializeApp(firebaseConfig);
export const firebaseApp = app;

// Connect to the specific named Firestore database with IndexedDB persistent local cache
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;

// Export the Firebase Authentication instance and ensure local session persistence in browsers
export const auth = getAuth(app);
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to Firebase's built-in persistence chain if localStorage is restricted
  });
}
export const storage = getStorage(app);

/** Returns a fresh Firebase ID token for the active user, or null when unauthenticated/demo. */
export async function getAuthIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

/** Supported Firestore operation categories for structured error reporting. */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/** Diagnostic JSON payload attached to Firestore permission/runtime errors. */
export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

/**
 * Formats and re-throws a Firestore error with authenticated user context
 * so security rule rejections can be diagnosed quickly.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error Info:', serialized);
  throw new Error(serialized);
}

/**
 * Performs a lightweight server fetch on startup to verify Firestore reachability,
 * falling back quietly to offline cache mode if the network times out.
 */
export async function testFirestoreConnection(): Promise<void> {
  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Connection check timeout')), 2500)
    );
    await Promise.race([
      getDocFromServer(doc(db, 'health', 'ping')),
      timeoutPromise,
    ]);
  } catch (err) {
    if (err instanceof Error && err.message.includes('the client is offline')) {
      console.warn('Firestore appears offline (using cached mode).');
    }
  }
}

export interface PersistedChatTurn {
  id: string;
  uid: string;
  role: 'user' | 'model';
  text: string;
  mode?: string;
  createdAt: string;
  webSources?: Array<{ title: string; uri: string }>;
  mapSources?: Array<{ title: string; uri: string; reviewSnippets?: string[] }>;
}

export interface PersistedPlace {
  id: string;
  uid: string;
  title: string;
  uri?: string;
  note?: string;
  createdAt: string;
}

export interface PersistedTranscription {
  id: string;
  uid: string;
  text: string;
  languageHint?: string;
  createdAt: string;
}

export async function saveUserChatToFirestore(turn: PersistedChatTurn): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== turn.uid) return;
  const path = `users/${turn.uid}/chats/${turn.id}`;
  try {
    await setDoc(doc(db, 'users', turn.uid, 'chats', turn.id), turn);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadUserChatsFromFirestore(uid: string): Promise<PersistedChatTurn[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const path = `users/${uid}/chats`;
  try {
    const q = query(collection(db, 'users', uid, 'chats'), orderBy('createdAt', 'asc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PersistedChatTurn);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function savePlaceToFirestore(place: PersistedPlace): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== place.uid) return;
  const path = `users/${place.uid}/savedPlaces/${place.id}`;
  try {
    await setDoc(doc(db, 'users', place.uid, 'savedPlaces', place.id), place);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveTranscriptionToFirestore(note: PersistedTranscription): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== note.uid) return;
  const path = `users/${note.uid}/transcriptions/${note.id}`;
  try {
    await setDoc(doc(db, 'users', note.uid, 'transcriptions', note.id), note);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
