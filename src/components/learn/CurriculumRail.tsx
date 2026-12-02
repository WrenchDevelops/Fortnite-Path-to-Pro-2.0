'use client';

import { Bookmark, Check, ChevronDown, FileText, Lock, PanelRight, Play, RectangleHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ClassroomCourse } from '../../lib/classroom';
import type { LessonPlayback } from '../../lib/lesson-progress';
import { formatClock } from '../../lib/lesson-study';
import { Button } from '../ui/Button';

export function CurriculumRail({
  course, currentId, completedIds, bookmarkedIds, playback, unlocked, playing, onClose, theaterAvailable, onTheater, footerRef,
}: {
  footerRef: (node: HTMLDivElement | null) => void;
  course: ClassroomCourse;
  currentId: string;
  completedIds: string[];
  bookmarkedIds: string[];
  playback: Record<string, LessonPlayback>;
  unlocked: boolean;
  playing: boolean;
  onClose: () => void;
  theaterAvailable: boolean;
  onTheater: () => void;
}) {
  const lessons = course.modules.flatMap((module) => module.lessons);
  const done = lessons.filter((lesson) => completedIds.includes(lesson.id)).length;
  const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const currentModule = course.modules.find((module) => module.lessons.some((lesson) => lesson.id === currentId))?.id;
  const [open, setOpen] = useState<string[]>(() => currentModule ? [currentModule] : []);

  useEffect(() => {
    if (!currentModule) return;
    setOpen((current) => current.includes(currentModule) ? current : [...current, currentModule]);
    const item = document.getElementById(`learn-lesson-${currentId}`);
    item?.scrollIntoView({ block: 'nearest' });
  }, [currentId, currentModule]);

  return (
    <nav className="learn-rail" aria-label="Course content">
      <div className="learn-rail__summary">
        <div className="learn-rail__head">
          <h2>{course.title}</h2>
          <div className="learn-rail__tools">
            <Button className="learn-tool learn-rail__hide" variant="icon-only" size="small" aria-pressed="true" aria-label="Hide course content" onClick={onClose}><PanelRight className="icon" /></Button>
            <Button className="learn-tool learn-rail__close" variant="icon-only" size="small" aria-label="Close course content" onClick={onClose}><PanelRight className="icon" /></Button>
            {theaterAvailable && <Button className="learn-tool" variant="icon-only" size="small" aria-pressed="false" aria-label="Enter theater mode" onClick={onTheater}><RectangleHorizontal className="icon" /></Button>}
          </div>
        </div>
        <p className="learn-rail__count">{done} of {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'} completed</p>
        <div className="learn-progress" role="progressbar" aria-label="Course progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <span style={{ inlineSize: `${percent}%` }} />
        </div>
      </div>
      <div className="learn-rail__list">
      {course.modules.map((module) => {
        const expanded = open.includes(module.id);
        const panelId = `learn-module-${module.id}`;
        const moduleDone = module.lessons.filter((item) => completedIds.includes(item.id)).length;
        return (
          <section className={expanded ? 'learn-module is-open' : 'learn-module'} key={module.id}>
            <h3>
              <button className="learn-module__toggle" type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => setOpen((current) => expanded ? current.filter((id) => id !== module.id) : [...current, module.id])}>
                <span className="learn-module__name">{module.title}</span>
                <span className="learn-module__count">{moduleDone}/{module.lessons.length}</span>
                <span className="sr-only">{moduleDone} of {module.lessons.length} complete</span>
                <ChevronDown className="icon icon--small" aria-hidden="true" />
              </button>
            </h3>
            <div className="learn-module__panel" id={panelId}>
              <div className="learn-module__clip" inert={!expanded}>
                <ul className="learn-lessons">
                  {module.lessons.map((lesson) => {
                    const completed = completedIds.includes(lesson.id);
                    const bookmarked = bookmarkedIds.includes(lesson.id);
                    const watched = playback[lesson.id];
                    const ratio = watched && watched.duration > 0 ? Math.min(1, watched.position / watched.duration) : 0;
                    const current = lesson.id === currentId;
                    const locked = !unlocked && !lesson.preview;
                    const started = !completed && ratio > 0.02 && ratio < 0.98;
                    const live = current && playing;
                    const known = lesson.durationSeconds && lesson.durationSeconds > 0 ? lesson.durationSeconds : watched?.duration || 0;
                    const length = known > 0 ? formatClock(known) : lesson.type === 'text' ? 'Read' : '';
                    const className = [
                      'learn-lesson',
                      current ? 'is-current' : '',
                      live ? 'is-playing' : '',
                      completed ? 'is-complete' : '',
                      bookmarked ? 'is-bookmarked' : '',
                      started ? 'is-started' : '',
                      locked ? 'is-locked' : '',
                    ].filter(Boolean).join(' ');
                    return (
                      <li key={lesson.id}>
                        <Link id={`learn-lesson-${lesson.id}`} className={className} href={`/learn/${course.slug}/${lesson.id}`} aria-current={current ? 'page' : undefined}>
                          <span className="learn-lesson__thumb">
                            {lesson.thumbnail ? <img src={lesson.thumbnail} alt="" /> : lesson.type === 'text' ? <FileText className="icon icon--small" aria-hidden="true" /> : <Play className="icon icon--small" aria-hidden="true" />}
                            {length && <span className="learn-lesson__length">{length}</span>}
                            {started && <span className="learn-lesson__watch" aria-hidden="true"><span style={{ inlineSize: `${Math.round(ratio * 100)}%` }} /></span>}
                          </span>
                          <span className="learn-lesson__copy">
                            <strong className="learn-lesson__title">{lesson.title}</strong>
                            {(bookmarked || completed || live || locked) && (
                              <span className="learn-lesson__badges" aria-hidden="true">
                                {bookmarked && <Bookmark className="learn-lesson__badge is-bookmark" fill="currentColor" strokeWidth={2} />}
                                {live ? <LiveMark /> : completed ? <Check className="learn-lesson__badge is-complete" strokeWidth={2.5} /> : locked ? <Lock className="learn-lesson__badge is-locked" strokeWidth={2} /> : null}
                              </span>
                            )}
                          </span>
                          {live && <span className="sr-only">Playing</span>}
                          {completed && <span className="sr-only">Completed</span>}
                          {bookmarked && <span className="sr-only">Bookmarked</span>}
                          {started && <span className="sr-only">In progress</span>}
                          {locked && <span className="sr-only">Locked</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>
        );
      })}
      </div>
      <div className="learn-rail__footer" ref={footerRef} />
    </nav>
  );
}

function LiveMark() {
  return (
    <span className="learn-live">
      <span />
      <span />
      <span />
    </span>
  );
}
