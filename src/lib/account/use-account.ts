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
  const [profileReady, setProfileReady] = useState(false);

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
          setProfileReady(true);
          return;
        }
        // Auth and the cached profile can paint immediately. The server refresh
        // continues in the background so the shell never waits on the network.
        setReady(true);
        setProfileReady(Boolean(readProfile()));
        void syncAccountFromServer().finally(() => {
          setProfile(readProfile());
          setProfileReady(true);
        });
      }, () => { setUser(null); setReady(true); setProfileReady(true); });
    } catch {
      setReady(true);
      setProfileReady(true);
    }
    return () => {
      stop();
      window.removeEventListener('profile-updated', update);
      window.removeEventListener('storage', update);
    };
  }, []);

  return { user, profile, ready, profileReady };
}
