'use client';

import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { Bookmark, Check, ChevronLeft, ChevronRight, Lock, PanelRight, RectangleHorizontal } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { ClassroomCourse } from '../../lib/classroom';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { hasCourseAccess, type AccessState } from '../../lib/masterclass-access';
import { payloadFromResponse, type LessonPayload } from '../../lib/lesson-study';
import { armedAfterUncomplete, evaluateAutoComplete } from '../../lib/lesson-auto-complete';
import {
  deletePersonalNote,
  emptyProgress,
  rememberLesson,
  savePersonalNote,
  savePlayback,
  setLessonBookmarked,
  setLessonCompleted,
  watchCourseProgress,
  type CourseProgress,
} from '../../lib/lesson-progress';
import { catalogBreadcrumbTrail } from '../../lib/catalog-breadcrumbs';
import { creatorMarks } from '../../lib/masterclass-catalog';
import { AuthDialog, type AuthMode } from '../shell/AuthDialog';
import { CatalogBreadcrumb } from '../shell/CatalogBreadcrumb';
import { Button } from '../ui/Button';
import { CurriculumRail } from './CurriculumRail';
import { LessonVideo, type LessonVideoHandle } from './LessonVideo';
import { LessonNotes, StudyPanels } from './StudyPanels';

type Delivery =
  | { status: 'idle' | 'loading' }
  | { status: 'locked' }
  | { status: 'error'; message: string }
  | { status: 'ready'; payload: LessonPayload };

export function Classroom({ course, lessonId }: { course: ClassroomCourse; lessonId: string | null }) {
  const router = useRouter();
  const [railFooter, setRailFooter] = useState<HTMLDivElement | null>(null);
  const videoRef = useRef<LessonVideoHandle>(null);
  const armed = useRef(true);
  const flat = useMemo(() => course.modules.flatMap((module) => module.lessons.map((lesson) => ({ ...lesson, moduleId: module.id, moduleTitle: module.title }))), [course.modules]);
  const lesson = flat.find((item) => item.id === lessonId) ?? null;
  const lessonIndex = lesson ? flat.findIndex((item) => item.id === lesson.id) : -1;
  const [access, setAccess] = useState<AccessState | 'loading'>('loading');
  const [uid, setUid] = useState<string | null>(null);
  const [progress, setProgress] = useState<CourseProgress>(emptyProgress);
  const [progressReady, setProgressReady] = useState(false);
  const [delivery, setDelivery] = useState<Delivery>({ status: 'idle' });
  const [retry, setRetry] = useState(0);
  const [time, setTime] = useState(0);
  const [railOpen, setRailOpen] = useState(true);
  const [theater, setTheater] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<'complete' | 'bookmark' | 'note' | null>(null);
  const [saveError, setSaveError] = useState('');
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const accent = { '--learn-accent': course.accent } as CSSProperties;
  const unlocked = access !== 'loading' && hasCourseAccess(access);
  const completed = lesson ? progress.completedLessonIds.includes(lesson.id) : false;
  const bookmarked = lesson ? progress.bookmarkedLessonIds.includes(lesson.id) : false;
  const playback = lesson ? progress.playback[lesson.id] : undefined;
  const lessonNotes = lesson ? progress.notes.filter((note) => note.lessonId === lesson.id) : [];
  const previous = lessonIndex > 0 ? flat[lessonIndex - 1] : null;
  const next = lessonIndex >= 0 && lessonIndex < flat.length - 1 ? flat[lessonIndex + 1] : null;
  const watchable = delivery.status === 'ready' && delivery.payload.kind === 'video' && Boolean(delivery.payload.url);

  useLayoutEffect(() => {
    setDelivery({ status: 'loading' });
  }, [lessonId]);

  useLayoutEffect(() => {
    const storedRail = sessionStorage.getItem(`learn-rail:${course.slug}`);
    const storedTheater = sessionStorage.getItem(`learn-theater:${course.slug}`);
    if (storedRail === 'open' || storedRail === 'closed') setRailOpen(storedRail === 'open');
    else if (window.matchMedia('(max-width: 1023px)').matches) setRailOpen(false);
    setTheater(storedTheater === 'on');
  }, [course.slug]);

  useEffect(() => {
    if (!theater) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setTheater(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [theater]);

  useEffect(() => {
    let stop = () => {};
    let unsub = () => {};
    const controller = new AbortController();
    async function loadAccess(token?: string) {
      try {
        const response = await fetch(`/api/masterclasses/${course.slug}/access`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
          signal: controller.signal,
        });
        const body = response.ok ? await response.json() as { state?: AccessState } : { state: 'none' as const };
        if (!controller.signal.aborted) setAccess(body.state || 'none');
      } catch {
        if (!controller.signal.aborted) setAccess('none');
      }
    }
    try {
      stop = onAuthStateChanged(getAuth(getFirebaseWebApp()), (user) => {
        unsub();
        if (!user) {
          setUid(null);
          setProgress(emptyProgress());
          setProgressReady(true);
          void loadAccess();
          return;
        }
        setUid(user.uid);
        setProgressReady(false);
        unsub = watchCourseProgress(user.uid, course.courseId, (nextProgress) => {
          setProgress(nextProgress);
          setProgressReady(true);
        });
        void user.getIdToken().then((token) => loadAccess(token)).catch(() => loadAccess());
      });
    } catch {
      setAccess('none');
      setProgressReady(true);
    }
    return () => {
      controller.abort();
      stop();
      unsub();
    };
  }, [course.courseId, course.slug]);

  useEffect(() => {
    if (lessonId || !progressReady || flat.length === 0) return;
    const resume = progress.lastLessonId && flat.some((item) => item.id === progress.lastLessonId) ? progress.lastLessonId : flat[0].id;
    router.replace(`/learn/${course.slug}/${resume}`);
  }, [course.slug, flat, lessonId, progress.lastLessonId, progressReady, router]);

  useEffect(() => {
    if (!lesson) return;
    if (access === 'loading') return;
    const open = lesson.preview || hasCourseAccess(access);
    if (!open) {
      setDelivery({ status: 'locked' });
      return;
    }
    const controller = new AbortController();
    setDelivery({ status: 'loading' });
    setTime(0);
    void (async () => {
      try {
        let token = '';
        try { token = await getAuth(getFirebaseWebApp()).currentUser?.getIdToken() || ''; } catch { token = ''; }
        const response = await fetch(`/api/masterclasses/${course.slug}/lessons/${encodeURIComponent(lesson.id)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
          signal: controller.signal,
        });
        const body = await response.json() as { error?: string };
        if (!response.ok) {
          setDelivery({ status: 'error', message: body.error || 'This lesson could not be opened.' });
          return;
        }
        const payload = payloadFromResponse(body);
        if (!payload) {
          setDelivery({ status: 'error', message: 'This lesson could not be opened.' });
          return;
        }
        setDelivery({ status: 'ready', payload });
      } catch {
        if (!controller.signal.aborted) setDelivery({ status: 'error', message: 'This lesson could not be opened.' });
      }
    })();
    return () => controller.abort();
  }, [access, course.slug, lesson, retry]);

  useEffect(() => {
    if (!lesson) return;
    armed.current = !progress.completedLessonIds.includes(lesson.id);
  }, [lesson?.id]);

  useEffect(() => {
    if (!lesson) return;
    if (progress.completedLessonIds.includes(lesson.id)) armed.current = false;
  }, [lesson, progress.completedLessonIds]);

  useEffect(() => {
    if (!uid || !lesson || delivery.status !== 'ready') return;
    void rememberLesson(uid, course.courseId, lesson.id).catch(() => undefined);
  }, [course.courseId, delivery.status, lesson, uid]);

  useEffect(() => {
    if (theater && !watchable) setTheater(false);
  }, [theater, watchable]);

  useEffect(() => { setPlaying(false); }, [lesson?.id]);

  const onPlayback = useCallback((position: number, duration: number) => {
    if (!uid || !lesson) return;
    void savePlayback(uid, course.courseId, lesson.id, position, duration).then(() => setSaveError('')).catch(() => setSaveError('Your place in the video didn’t save.'));
  }, [course.courseId, lesson, uid]);

  const onTick = useCallback((position: number, duration: number) => {
    setTime(position);
    if (!uid || !lesson || duration <= 0) return;
    const result = evaluateAutoComplete({
      position,
      duration,
      armed: armed.current,
      completed: progress.completedLessonIds.includes(lesson.id),
    });
    armed.current = result.nextArmed;
    if (!result.shouldComplete) return;
    void setLessonCompleted(uid, course.courseId, lesson.id, true)
      .then(() => setSaveError(''))
      .catch(() => {
        armed.current = true;
        setSaveError('Lesson completion didn’t save.');
      });
  }, [course.courseId, lesson, progress.completedLessonIds, uid]);

  async function toggleComplete() {
    if (!uid || !lesson || busy) return;
    setBusy('complete');
    setSaveError('');
    try {
      await setLessonCompleted(uid, course.courseId, lesson.id, !completed);
      if (completed) {
        const current = videoRef.current?.currentTime() ?? time;
        const length = progress.playback[lesson.id]?.duration || 0;
        armed.current = armedAfterUncomplete(current, length > 0 ? length : Math.max(current, 1));
      }
    } catch {
      setSaveError('Lesson completion didn’t save.');
    } finally {
      setBusy(null);
    }
  }

  async function toggleBookmark() {
    if (!uid || !lesson || busy) return;
    setBusy('bookmark');
    setSaveError('');
    try {
      await setLessonBookmarked(uid, course.courseId, lesson.id, !bookmarked);
    } catch {
      setSaveError('That bookmark didn’t save.');
    } finally {
      setBusy(null);
    }
  }

  function seek(seconds: number) {
    videoRef.current?.seek(seconds);
    setTime(seconds);
  }

  if (!flat.length) {
    return (
      <div className="learn" style={accent}>
        <p className="learn-opening">Lessons for this masterclass are not published yet.</p>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="learn" style={accent}>
        <p className="learn-opening">Opening your lesson…</p>
      </div>
    );
  }

  const status = completed ? 'Completed' : playback && playback.position > 3 ? 'In progress' : 'Not started';
  const instructors = creatorMarks(course.creator);

  return (
    <div className={`learn${railOpen ? '' : ' learn--rail-closed'}${theater ? ' learn--theater' : ''}`} style={accent}>
      <header className="learn-bar">
        <CatalogBreadcrumb items={catalogBreadcrumbTrail(`/${course.slug}`).map((item, index, list) => index === list.length - 1 ? { ...item, href: `/${course.slug}` } : item)} />
        {(!railOpen || theater) && <div className="learn-bar__tools">
          <Button className="learn-tool" variant="icon-only" size="small" aria-pressed={railOpen} aria-label={railOpen ? 'Hide course content' : 'Show course content'} onClick={() => {
            const next = !railOpen;
            sessionStorage.setItem(`learn-rail:${course.slug}`, next ? 'open' : 'closed');
            setRailOpen(next);
          }}>
            <PanelRight className="icon" />
          </Button>
          {watchable && (
            <Button className="learn-tool" variant="icon-only" size="small" aria-pressed={theater} aria-label={theater ? 'Exit theater mode' : 'Enter theater mode'} onClick={() => {
              const next = !theater;
              sessionStorage.setItem(`learn-theater:${course.slug}`, next ? 'on' : 'off');
              setTheater(next);
            }}>
              <RectangleHorizontal className="icon" />
            </Button>
          )}
        </div>}
      </header>
      <div className="learn-body">
        <div className="learn-main">
          <div className="learn-stage">
            <div className={lesson.thumbnail && delivery.status !== 'ready' ? 'learn-screen learn-screen--poster' : 'learn-screen'}>
              {lesson.thumbnail && delivery.status !== 'ready' && <img className="learn-screen__poster" src={lesson.thumbnail} alt="" />}
              {watchable && delivery.status === 'ready' && delivery.payload.url ? (
                <LessonVideo
                  ref={videoRef}
                  lessonId={lesson.id}
                  title={lesson.title}
                  url={delivery.payload.url}
                  poster={lesson.thumbnail}
                  startAt={(() => { const raw = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('t'); const value = raw === null ? NaN : Number(raw); return Number.isFinite(value) && value >= 0 ? value : playback?.position || 0; })()}
                  cues={delivery.payload.transcript.status === 'ready' ? delivery.payload.transcript.cues : null}
                  theater={theater}
                  onPlayingChange={setPlaying}
                  onTheater={() => {
                    const next = !theater;
                    sessionStorage.setItem(`learn-theater:${course.slug}`, next ? 'on' : 'off');
                    setTheater(next);
                  }}
                  onTick={onTick}
                  onPlayback={onPlayback}
                />
              ) : delivery.status === 'ready' && delivery.payload.kind === 'text' ? (
                <div className="learn-screen__fallback learn-reading">
                  <LessonNotes notes={delivery.payload.notes} />
                </div>
              ) : (
                <div className="learn-screen__fallback">
                  {delivery.status === 'loading' || delivery.status === 'idle' || access === 'loading' ? (
                    <div className="learn-skeleton" role="status" aria-label="Opening lesson">
                      <span className="learn-skeleton__play" aria-hidden="true" />
                      <span className="learn-skeleton__controls" aria-hidden="true"><i /><i /><i /></span>
                      <span className="sr-only">Opening lesson…</span>
                    </div>
                  ) : delivery.status === 'error' ? (
                    <div className="learn-gate">
                      <h2>This lesson didn’t open</h2>
                      <p>{delivery.message}</p>
                      <Button type="button" onClick={() => setRetry((count) => count + 1)}>Try again</Button>
                    </div>
                  ) : (
                    <div className="learn-gate">
                      <Lock className="icon icon--large" aria-hidden="true" />
                      <h2>This lesson is locked</h2>
                      <p>{uid ? `Get ${course.title} to watch this lesson and save your progress.` : `Sign in if you already have ${course.title}. You can also get the masterclass to unlock every lesson.`}</p>
                      <div className="learn-gate__actions">
                        {!uid && <Button type="button" onClick={() => setAuthMode('login')}>Sign in</Button>}
                        <Button variant="secondary" href={`/${course.slug}`}>View masterclass</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="learn-below" hidden={theater} key={lesson.id}>
            {(() => { const meta = <div className="learn-meta">
              <div className="learn-meta__bar">
                <div className="learn-meta__copy">
                  <div className="learn-meta__title">
                    <h1>{lesson.title}</h1>
                    <div className="learn-toggles">
                      <Button
                        className="learn-mark"
                        variant="icon-only"
                        size="small"
                        aria-pressed={bookmarked}
                        aria-label={bookmarked ? 'Remove lesson bookmark' : 'Bookmark this lesson'}
                        disabled={!uid || busy === 'bookmark'}
                        onClick={() => void toggleBookmark()}
                      >
                        <Bookmark className="icon" fill={bookmarked ? 'currentColor' : 'none'} strokeWidth={2} />
                      </Button>
                      <Button
                        className="learn-complete"
                        variant="icon-only"
                        size="small"
                        type="button"
                        aria-pressed={completed}
                        aria-label={completed ? 'Mark lesson incomplete' : 'Mark lesson complete'}
                        disabled={!uid || busy === 'complete'}
                        onClick={() => void toggleComplete()}
                      >
                        <Check className="icon" strokeWidth={completed ? 2.75 : 2.25} />
                      </Button>
                    </div>
                  </div>
                  <p className="learn-meta__facts">
                    <span className="learn-instructor">
                      <span className="sr-only">Instructor</span>
                      {instructors.length > 0 && (
                        <span className="learn-instructor__marks">
                          {instructors.map((mark) => <img key={mark.name} src={mark.src} alt="" width={22} height={22} />)}
                        </span>
                      )}
                      <span>{course.creator}</span>
                    </span>
                    <span>Lesson {lessonIndex + 1} of {flat.length}</span>
                    <span className={completed ? 'learn-status is-done' : playback && playback.position > 3 ? 'learn-status is-progress' : 'learn-status'}>{status}</span>
                  </p>
                </div>
                <div className="learn-meta__actions">
                  <div className="learn-stepper">
                    {previous ? <Button variant="ghost" size="small" href={`/learn/${course.slug}/${previous.id}`} leadingIcon={<ChevronLeft className="icon icon--small" />}>Previous</Button> : <Button variant="ghost" size="small" type="button" disabled leadingIcon={<ChevronLeft className="icon icon--small" />}>Previous</Button>}
                    {next ? <Button variant="ghost" size="small" href={`/learn/${course.slug}/${next.id}`} trailingIcon={<ChevronRight className="icon icon--small" />}>Next</Button> : <Button variant="ghost" size="small" type="button" disabled trailingIcon={<ChevronRight className="icon icon--small" />}>Next</Button>}
                  </div>
                </div>
              </div>
              {saveError && <p className="learn-save" role="status">{saveError}</p>}
            </div>; return railFooter && railOpen && !theater ? createPortal(meta, railFooter) : meta; })()}
            {delivery.status === 'ready' && (
              <StudyPanels
                tabTarget={null}
                payload={delivery.payload}
                time={time}
                signedIn={Boolean(uid)}
                notes={lessonNotes}
                saving={busy === 'note'}
                noteError={saveError}
                onSeek={seek}
                onSignIn={() => setAuthMode('login')}
                onSaveNote={async (body, timestamp, id) => {
                  if (!uid || !lesson) return;
                  const noteId = id && /^[A-Za-z0-9_-]{1,120}$/.test(id) ? id : crypto.randomUUID();
                  if (!id && progress.notes.length >= 200) {
                    setSaveError('Delete an older note before saving another.');
                    throw new Error('limit');
                  }
                  setBusy('note');
                  setSaveError('');
                  try {
                    await savePersonalNote(uid, course.courseId, {
                      id: noteId,
                      lessonId: lesson.id,
                      body,
                      timestamp,
                      updatedAt: Date.now(),
                    });
                  } catch (error) {
                    setSaveError('That note didn’t save. Try again.');
                    throw error;
                  } finally {
                    setBusy(null);
                  }
                }}
                onDeleteNote={(id) => {
                  if (!uid) return;
                  void deletePersonalNote(uid, course.courseId, id).catch(() => setSaveError('That note didn’t delete. Try again.'));
                }}
              />
            )}
          </div>
        </div>
        {railOpen && !theater && (
          <CurriculumRail footerRef={setRailFooter} course={course} currentId={lesson.id} completedIds={progress.completedLessonIds} bookmarkedIds={progress.bookmarkedLessonIds} playback={progress.playback} unlocked={unlocked} playing={playing} theaterAvailable={watchable} onTheater={() => {
            sessionStorage.setItem(`learn-theater:${course.slug}`, 'on');
            setTheater(true);
          }} onClose={() => {
            sessionStorage.setItem(`learn-rail:${course.slug}`, 'closed');
            setRailOpen(false);
          }} />
        )}
      </div>
      {authMode && <AuthDialog mode={authMode} onClose={() => setAuthMode(null)} />}
    </div>
  );
}


