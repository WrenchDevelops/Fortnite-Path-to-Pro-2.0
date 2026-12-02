'use client';

import { getAuth, onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { getFirebaseWebApp } from '../firebase-client';
import { readProfile, type LocalProfile } from '../profile/local-profile';
import { syncAccountFromServer } from './client';

export function useAccountSession() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const update = () => setProfile(readProfile());
    update();
    window.addEventListener('profile-updated', update);
    window.addEventListener('storage', update);
    let stop = () => {};
    try {
      stop = onAuthStateChanged(getAuth(getFirebaseWebApp()), (next) => {
        setUser(next);
        if (!next) {
          setReady(true);
          return;
        }
        void syncAccountFromServer().finally(() => {
          setProfile(readProfile());
          setReady(true);
        });
      }, () => { setUser(null); setReady(true); });
    } catch {
      setReady(true);
    }
    return () => {
      stop();
      window.removeEventListener('profile-updated', update);
      window.removeEventListener('storage', update);
    };
  }, []);

  return { user, profile, ready };
}
