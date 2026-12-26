import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import appletConfig from '../../firebase-applet-config.json';

export interface FirebasePublicConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const firebaseConfig: FirebasePublicConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  appId: env.VITE_FIREBASE_APP_ID || appletConfig.appId,
  apiKey: env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
  firestoreDatabaseId:
    env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
};

export const firebaseApp: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      appId: firebaseConfig.appId,
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
    });

function createAuthClient(): Auth {
  if (typeof window !== 'undefined') {
    try {
      return initializeAuth(firebaseApp, {
        persistence: [
          indexedDBLocalPersistence,
          browserLocalPersistence,
          browserSessionPersistence,
        ],
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      // Auth instance already initialized (e.g. Vite HMR reload)
    }
  }
  return getAuth(firebaseApp);
}

export const auth: Auth = createAuthClient();
export { browserPopupRedirectResolver };

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let gapiWarmupPromise: Promise<void> | null = null;

interface InternalAuthResolver {
  _initialize?: (authInstance: Auth) => Promise<unknown>;
  _originValidation?: (authInstance: Auth) => Promise<unknown>;
}

/**
 * Proactively warms GAPI, Firebase's __/auth/iframe bridge, and authorized-domain config
 * on the live auth._popupRedirectResolver instance before the user taps "Continue with Google".
 * Prevents the 5-second PING_TIMEOUT (auth/network-request-failed) on desktop & Android Chrome
 * and keeps window.open synchronous inside the click gesture.
 */
export function warmGoogleAuthPopup(forceReset = false): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve();
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve();
  }
  if (forceReset) {
    gapiWarmupPromise = null;
  }
  if (gapiWarmupPromise) return gapiWarmupPromise;

  const internalAuth = auth as unknown as {
    _popupRedirectResolver?: InternalAuthResolver | null;
  };
  const resolver = internalAuth._popupRedirectResolver;
  if (!resolver || typeof resolver._initialize !== 'function') {
    return Promise.resolve();
  }

  const runWarmup = async (allowRetry: boolean): Promise<void> => {
    try {
      await Promise.all([
        resolver._initialize?.(auth),
        resolver._originValidation?.(auth).catch(() => undefined),
      ]);
    } catch {
      if (allowRetry) {
        await new Promise(resolve => setTimeout(resolve, 900));
        return runWarmup(false);
      }
      // Allow subsequent retry when user clicks sign-in
      gapiWarmupPromise = null;
    }
  };

  gapiWarmupPromise = runWarmup(true);
  return gapiWarmupPromise;
}

function createFirestoreClient(): Firestore {
  const databaseId =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? firebaseConfig.firestoreDatabaseId
      : undefined;

  // Auto-detect buffering proxies (iframes/Cloud Run) without forcing legacy XHR long-polling,
  // which avoids Firestore 13.4.0 WatchChangeAggregator ca9 assertion races on concurrent queries.
  if (typeof window !== 'undefined') {
    try {
      const settings = {
        experimentalAutoDetectLongPolling: true,
      };
      return databaseId
        ? initializeFirestore(firebaseApp, settings, databaseId)
        : initializeFirestore(firebaseApp, settings);
    } catch {
      // Firestore instance already started (e.g. Vite HMR reload)
    }
  }

  return databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
}

export const db: Firestore = createFirestoreClient();

export const storage: FirebaseStorage = getStorage(firebaseApp);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let enableNetworkInFlight: Promise<void> | null = null;
let needsNetworkRecovery = false;
let lastEnableNetworkAt = 0;

export async function ensureFirestoreOnline(force = false): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    needsNetworkRecovery = true;
    return;
  }
  if (!force && !needsNetworkRecovery) {
    return;
  }
  if (enableNetworkInFlight) {
    return enableNetworkInFlight;
  }
  const now = Date.now();
  if (!needsNetworkRecovery && now - lastEnableNetworkAt < 4000) {
    return;
  }
  enableNetworkInFlight = (async () => {
    try {
      lastEnableNetworkAt = Date.now();
      await enableNetwork(db);
      needsNetworkRecovery = false;
    } catch {
      // Non-fatal if network is already active or transitioning
    } finally {
      enableNetworkInFlight = null;
    }
  })();
  return enableNetworkInFlight;
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    needsNetworkRecovery = true;
  });
  window.addEventListener('online', () => {
    if (needsNetworkRecovery) {
      void ensureFirestoreOnline(true);
    }
  });
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: Firestore client is offline.');
    }
  }
}

void testConnection();

export async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const user = auth.currentUser;
  const headers = new Headers(init.headers ?? {});
  if (user) {
    const token = await user.getIdToken();
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, {
    ...init,
    headers,
  });
}
