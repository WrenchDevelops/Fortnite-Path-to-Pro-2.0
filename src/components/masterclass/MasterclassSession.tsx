'use client';

import { getAuth } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import type { AccessState } from '../../lib/masterclass-access';

export type CourseAccess = { state: AccessState | 'loading'; completedLessonIds: string[] };

const CourseAccessContext = createContext<CourseAccess>({ state: 'loading', completedLessonIds: [] });

export function useCourseAccess() {
  return useContext(CourseAccessContext);
}

export function MasterclassSession({ slug, children }: { slug: string; children: ReactNode }) {
  const [access, setAccess] = useState<CourseAccess>({ state: 'loading', completedLessonIds: [] });

  useEffect(() => {
    let stop = () => {};
    const controller = new AbortController();
    async function load(token?: string) {
      try {
        const response = await fetch(`/api/masterclasses/${slug}/access`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) {
          setAccess({ state: 'none', completedLessonIds: [] });
          return;
        }
        const body = await response.json() as { state?: AccessState; completedLessonIds?: string[] };
        setAccess({
          state: body.state || 'none',
          completedLessonIds: Array.isArray(body.completedLessonIds) ? body.completedLessonIds.filter((id) => typeof id === 'string') : [],
        });
      } catch {
        if (!controller.signal.aborted) setAccess({ state: 'none', completedLessonIds: [] });
      }
    }
    try {
      stop = getAuth(getFirebaseWebApp()).onAuthStateChanged((user) => {
        if (!user) { void load(); return; }
        void user.getIdToken().then((token) => load(token)).catch(() => load());
      });
    } catch {
      void load();
    }
    return () => { controller.abort(); stop(); };
  }, [slug]);

  return <CourseAccessContext.Provider value={access}>{children}</CourseAccessContext.Provider>;
}
