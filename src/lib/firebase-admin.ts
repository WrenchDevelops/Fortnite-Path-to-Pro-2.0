import 'server-only';

import { applicationDefault, cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';

const appName = 'path-to-pro-admin';

/** Only use in trusted Node.js server code; Admin SDK access bypasses Firebase rules. */
export function getFirebaseAdminApp(): App {
  const existing = getApps().find((app) => app.name === appName);
  if (existing) return existing;
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const credential = serviceAccountJson
    ? cert(JSON.parse(serviceAccountJson) as ServiceAccount)
    : applicationDefault();
  return initializeApp({
    credential,
    projectId: process.env.FIREBASE_EMULATOR_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  }, appName);
}
