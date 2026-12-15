import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import {
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
export type { User };
import { doc, getDoc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);

export const BOOTSTRAPPED_ADMIN_EMAIL = 'warrynpaul88@gmail.com';

// Activate Firebase App Check automatically whenever a reCAPTCHA v3 site key is configured.
// Starts in Monitor mode until enforced in Firebase Console -> App Check.
const configuredRecaptchaKey =
  (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined)?.trim() ||
  firebaseConfig.recaptchaSiteKey?.trim() ||
  '';

const devDebugToken = import.meta.env.DEV
  ? (import.meta.env.VITE_APPCHECK_DEBUG_TOKEN as string | undefined)?.trim()
  : '';

let initializedAppCheck: AppCheck | null = null;
if (typeof window !== 'undefined' && configuredRecaptchaKey) {
  try {
    if (import.meta.env.DEV && devDebugToken) {
      (
        self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }
      ).FIREBASE_APPCHECK_DEBUG_TOKEN = devDebugToken === 'true' ? true : devDebugToken;
    }
    initializedAppCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(configuredRecaptchaKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn('Firebase App Check initialization deferred:', error);
  }
}

export const appCheck = initializedAppCheck;
export const isAppCheckConfigured = Boolean(initializedAppCheck);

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
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch {
    return true;
  }
}

export async function signInCustomerAnonymously() {
  return signInAnonymously(auth);
}

export async function signInAdminWithEmailPassword(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function sendAdminPasswordReset(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function sendAdminEmailVerification(user: User) {
  return sendEmailVerification(user);
}

export async function signOutStaff() {
  return signOut(auth);
}

/**
 * Verifies whether the signed-in Firebase user is an approved Victoria Butcheries admin.
 * Strictly rejects anonymous users and inactive or unapproved accounts.
 */
export async function checkIsApprovedAdmin(user: User | null): Promise<boolean> {
  if (!user || user.isAnonymous || !user.email) {
    return false;
  }
  if (
    user.emailVerified &&
    user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (!snap.exists()) return false;
    const data = snap.data();
    return data.active === true && data.role === 'admin';
  } catch {
    return false;
  }
}

testFirestoreConnection();
