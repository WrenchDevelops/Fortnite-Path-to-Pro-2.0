import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const appName = 'path-to-pro-web';

/** Firebase web configuration is public; access is controlled by Firebase security rules. */
export function getFirebaseWebApp(): FirebaseApp {
  const existing = getApps().find((app) => app.name === appName);
  if (existing) return existing;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  if (!apiKey || !projectId || !appId) throw new Error('Firebase web configuration is missing.');
  const app = initializeApp({
    apiKey,
    projectId,
    appId,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  }, appName);
  // Explicitly enabled only in local development and isolated emulator tests.
  if (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === 'true') {
    const authPort = Number(process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT || 9099);
    const firestorePort = Number(process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT || 8089);
    if (!Number.isInteger(authPort) || authPort < 1 || authPort > 65535 || !Number.isInteger(firestorePort) || firestorePort < 1 || firestorePort > 65535) throw new Error('Invalid Firebase emulator configuration.');
    connectAuthEmulator(getAuth(app), `http://127.0.0.1:${authPort}`, { disableWarnings: true });
    connectFirestoreEmulator(getFirestore(app), '127.0.0.1', firestorePort);
  }
  return app;
}
