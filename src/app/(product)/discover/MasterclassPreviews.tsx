'use client';

import { X, BookOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { Masterclass } from '../../../lib/masterclasses';
import { siteAsset } from '../../../lib/site-assets';

const artwork: Partial<Record<Masterclass['slug'], string>> = {
  beginner: siteAsset('/masterclasses/beginner.png'),
  intermediate: siteAsset('/masterclasses/intermediate.png'),
  advanced: siteAsset('/masterclasses/advanced.png'),
};

export function MasterclassPreviews({ courses }: { courses: Masterclass[] }) {
  const [selected, setSelected] = useState<Masterclass | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (selected && dialog.current && !dialog.current.open) dialog.current.showModal(); }, [selected]);
  const cover = selected && (artwork[selected.slug] || selected.artwork);
  return <>
    <div className="class-grid">{courses.map(course => <button type="button" className="class-card" key={course.slug} onClick={() => setSelected(course)}><div className="class-card__image">{(artwork[course.slug] || course.artwork) && <img src={artwork[course.slug] || course.artwork} alt="" loading="lazy" />}</div><h3>{course.title}</h3><p>By Deckzee <span aria-hidden="true">·</span> {course.difficulty}</p></button>)}</div>
    <dialog ref={dialog} className="course-preview" aria-labelledby="course-preview-title" onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {selected && <div className="course-preview__panel">
        <div className="course-preview__cover">{cover && <img src={cover} alt="" />}<Button variant="icon-only" size="medium" className="course-preview__close" aria-label="Close preview" leadingIcon={<X />} onClick={() => dialog.current?.close()} /></div>
        <div className="course-preview__body">
          <h2 id="course-preview-title">{selected.title}</h2>
          <p className="course-preview__creator">A Path to Pro masterclass by Deckzee</p>
          <p className="course-preview__meta">{selected.difficulty}{selected.lessons.length > 0 && <> <span aria-hidden="true"> · </span> {selected.lessons.length} lessons</>}</p>
          <p className="course-preview__description">{selected.description || `Explore the ${selected.difficulty.toLowerCase()} Path to Pro masterclass.`}</p>
          {selected.lessons.length > 0 && <section className="course-preview__lessons" aria-labelledby="course-preview-lessons"><h3 id="course-preview-lessons">What’s inside</h3><ul>{selected.lessons.slice(0, 3).map(lesson => <li key={lesson.id}><BookOpen size={18} aria-hidden="true" /><span>{lesson.title}</span>{lesson.duration && <span className="course-preview__duration">{lesson.duration}</span>}</li>)}</ul></section>}
        </div>
        <div className="course-preview__footer"><Button href={`/${selected.slug}`} size="large" className="course-preview__more">More info</Button></div>
      </div>}
    </dialog>
  </>;
}
