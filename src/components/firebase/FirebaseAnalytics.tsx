'use client';

import { useEffect } from 'react';
import { getFirebaseWebApp } from '../../lib/firebase-client';

/** Initialize Analytics only in supported production browsers. */
export function FirebaseAnalytics() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || !process.env.NEXT_PUBLIC_FIREBASE_API_KEY || !process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || !process.env.NEXT_PUBLIC_FIREBASE_APP_ID) return;
    let active = true;
    void import('firebase/analytics').then(async ({ getAnalytics, isSupported }) => {
      if (await isSupported() && active) getAnalytics(getFirebaseWebApp());
    }).catch(() => {
      // Analytics is optional and must not interrupt the application.
    });
    return () => { active = false; };
  }, []);
  return null;
}
