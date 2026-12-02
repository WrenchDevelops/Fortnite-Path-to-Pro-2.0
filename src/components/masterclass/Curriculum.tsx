'use client';

import { Check, ChevronDown, FileText, Lock, Play } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { hasCourseAccess } from '../../lib/masterclass-access';
import type { CourseModule } from '../../lib/masterclass-catalog';
import { lessonAnchor } from '../../lib/masterclasses';
import { useCourseAccess } from './MasterclassSession';

type Delivery = { kind: 'video'; url: string } | { kind: 'text'; body: string } | { kind: 'error'; message: string };

export function Curriculum({ slug, modules, videoCount, resourceCount, durationLabel }: { slug: string; modules: CourseModule[]; videoCount: number; resourceCount: number; durationLabel: string | null }) {
  const access = useCourseAccess();
  const router = useRouter();
  const openAccess = access.state !== 'loading' && hasCourseAccess(access.state);
  const [openId, setOpenId] = useState(modules[0]?.id ?? '');
  const [active, setActive] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const id = window.location.hash.replace(/^#/, '');
    if (!id) return;
    const lesson = modules.flatMap((module) => module.lessons).find((item) => lessonAnchor(item.id) === id);
    if (lesson) {
      const module = modules.find((item) => item.lessons.some((entry) => entry.id === lesson.id));
      if (module) setOpenId(module.id);
    }
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, [modules]);

  async function openLesson(id: string, preview: boolean) {
    if (!preview && !openAccess) return;
    if (openAccess) {
      router.push(`/learn/${slug}/${id}`);
      return;
    }
    setActive(id);
    setDelivery(null);
    dialog.current?.showModal();
    try {
      let token = '';
      try { token = await getAuth(getFirebaseWebApp()).currentUser?.getIdToken() || ''; } catch { token = ''; }
      const response = await fetch(`/api/masterclasses/${slug}/lessons/${encodeURIComponent(id)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: 'no-store',
      });
      const body = await response.json() as { kind?: string; url?: string; body?: string; error?: string };
      if (!response.ok || (body.kind === 'video' && !body.url) || (body.kind === 'text' && !body.body)) {
        setDelivery({ kind: 'error', message: body.error || 'This lesson could not be opened.' });
        return;
      }
      setDelivery(body.kind === 'text' ? { kind: 'text', body: body.body || '' } : { kind: 'video', url: body.url || '' });
    } catch {
      setDelivery({ kind: 'error', message: 'This lesson could not be opened.' });
    }
  }

  const summary = [
    videoCount > 0 ? `${videoCount} ${videoCount === 1 ? 'video' : 'videos'}` : '',
    modules.length > 0 ? `${modules.length} ${modules.length === 1 ? 'module' : 'modules'}` : '',
    durationLabel || '',
    resourceCount > 0 ? `${resourceCount} ${resourceCount === 1 ? 'reading' : 'readings'}` : '',
  ].filter(Boolean);

  return (
    <section className="mc-included" id="curriculum" aria-labelledby="included-title">
      <div className="mc-included__heading">
        <h2 id="included-title">What’s included</h2>
        <p>Full masterclass curriculum</p>
      </div>
      {summary.length > 0 && <p className="mc-included__summary">{summary.join(' · ')}</p>}
      {modules.length === 0 ? <p className="mc-empty">Lessons for this masterclass are not published yet.</p> : <div className="mc-modules">
        {modules.map((module, index) => {
          const open = openId === module.id;
          const panelId = `module-${module.id}`;
          return (
            <section className={open ? 'mc-module is-open' : 'mc-module'} key={module.id}>
              <h3>
                <button className="mc-module__toggle" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpenId(open ? '' : module.id)}>
                  <span>Module {String(index + 1).padStart(2, '0')} — {module.title}</span>
                  <ChevronDown aria-hidden="true" />
                </button>
              </h3>
              <div className="mc-module__panel" id={panelId}>
                <div className="mc-module__clip" inert={!open}>
                  <ul className="mc-lessons">
                    {module.lessons.map((lesson) => {
                      const completed = access.completedLessonIds.includes(lesson.id);
                      const unlocked = lesson.preview || openAccess;
                      const anchor = lessonAnchor(lesson.id);
                      return (
                        <li key={lesson.id} id={anchor || undefined}>
                          <button className="mc-lesson" type="button" aria-disabled={unlocked ? undefined : true} onClick={() => { if (unlocked) void openLesson(lesson.id, Boolean(lesson.preview)); }}>
                            <span className="mc-lesson__thumb">{lesson.thumbnail ? <img src={lesson.thumbnail} alt="" /> : lesson.type === 'text' ? <FileText aria-hidden="true" /> : <Play aria-hidden="true" />}</span>
                            <span className="mc-lesson__copy">
                              <span className="mc-lesson__title">{lesson.title}</span>
                              {lesson.summary && <span className="mc-lesson__summary">{lesson.summary}</span>}
                            </span>
                            <span className="mc-lesson__meta">
                              {lesson.preview && <span>Preview</span>}
                              {lesson.duration && <span>{lesson.duration}</span>}
                              {completed ? <Check aria-label="Completed" /> : unlocked ? <Play aria-label={lesson.preview ? 'Play preview' : 'Play lesson'} /> : <Lock aria-label="Locked" />}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </section>
          );
        })}
      </div>}
      <dialog ref={dialog} className="mc-player" aria-labelledby={titleId} onClose={() => { setActive(null); setDelivery(null); }} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="mc-player__panel">
          <button className="mc-player__close" type="button" onClick={() => dialog.current?.close()}>Close</button>
          <h2 id={titleId}>{modules.flatMap((module) => module.lessons).find((lesson) => lesson.id === active)?.title || 'Lesson'}</h2>
          {!delivery && <p className="mc-player__status">Opening lesson…</p>}
          {delivery?.kind === 'error' && <p className="mc-player__status">{delivery.message}</p>}
          {delivery?.kind === 'video' && <div className="mc-player__video"><video controls playsInline src={delivery.url} /></div>}
          {delivery?.kind === 'text' && <div className="mc-player__text">{delivery.body}</div>}
        </div>
      </dialog>
    </section>
  );
}
