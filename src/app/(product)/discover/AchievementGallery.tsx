'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, X } from 'lucide-react';
import { money } from '../../../lib/masterclass-catalog';
import { siteAsset } from '../../../lib/site-assets';
import { deckzeeResults } from './discovery-content';

const AUTO_MS = 4300;
const RESUME_MS = 6500;
const spring = { type: 'spring' as const, stiffness: 150, damping: 24, mass: 0.9 };
const detailEase = [0.22, 1, 0.36, 1] as const;

export function AchievementGallery() {
  const dialog = useRef<HTMLDialogElement>(null);
  const dragging = useRef(false);
  const resumeTimer = useRef<number | null>(null);
  const [selected, setSelected] = useState(0);
  const [spread, setSpread] = useState(false);
  const [inView, setInView] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [direction, setDirection] = useState(1);
  const [progressTick, setProgressTick] = useState(0);
  const reducedMotion = useReducedMotion();
  const result = deckzeeResults[selected];
  const count = deckzeeResults.length;
  const autoplay = Boolean(spread && inView && !hovering && !focused && !viewerOpen && !reducedMotion && count > 1);

  function clearResume() {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = null;
  }

  function pauseTemporarily() {
    setHovering(true);
    clearResume();
    resumeTimer.current = window.setTimeout(() => {
      setHovering(false);
      resumeTimer.current = null;
    }, RESUME_MS);
  }

  function navigate(offset: number, fromUser = false) {
    setDirection(offset < 0 ? -1 : 1);
    setSelected((current) => (current + offset + count) % count);
    setProgressTick((tick) => tick + 1);
    if (fromUser) pauseTemporarily();
  }

  const openViewer = () => {
    dialog.current?.showModal();
    setViewerOpen(true);
    clearResume();
  };
  const closeViewer = () => setViewerOpen(false);

  useEffect(() => () => clearResume(), []);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setInterval(() => {
      if (document.hidden || dragging.current) return;
      setDirection(1);
      setSelected((current) => (current + 1) % count);
      setProgressTick((tick) => tick + 1);
    }, AUTO_MS);
    return () => window.clearInterval(timer);
  }, [autoplay, count]);

  return <>
    <div
      className="achievement-deck"
      aria-label="Deckzee's tournament achievements"
      onMouseEnter={() => { clearResume(); setHovering(true); }}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => { clearResume(); setFocused(true); }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          navigate(event.key === 'ArrowLeft' ? -1 : 1, true);
        }
      }}
    >
      <motion.div
        className="achievement-deck__stage"
        onViewportEnter={() => { setSpread(true); setInView(true); }}
        onViewportLeave={() => setInView(false)}
        viewport={{ amount: 0.35 }}
      >
        {deckzeeResults.map(({ event, placement, image, leaderboard }, index) => {
          let offset = index - selected;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const distance = Math.abs(offset);
          const visible = distance <= 3;
          const active = offset === 0;
          return <motion.div className="achievement-deck__card" key={leaderboard}
            initial={false}
            animate={{
              x: spread || reducedMotion ? `${offset * 28}%` : '0%',
              y: spread || reducedMotion ? distance * 14 : 0,
              rotate: spread || reducedMotion ? offset * 5.5 : 0,
              scale: active ? 1.08 : Math.max(0.72, 0.88 - distance * 0.05),
              opacity: visible ? (active ? 1 : Math.max(0.45, 0.84 - distance * 0.12)) : 0,
              filter: active || reducedMotion ? 'brightness(1)' : `brightness(${Math.max(0.58, 0.9 - distance * 0.12)})`,
            }}
            transition={reducedMotion ? { duration: 0 } : spring}
            style={{ zIndex: count - distance, pointerEvents: visible ? 'auto' : 'none' }}
            drag={active ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18}
            onDragStart={() => { dragging.current = true; pauseTemporarily(); }}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.x) > 45 || Math.abs(info.velocity.x) > 400) navigate(info.offset.x < 0 ? 1 : -1, true);
              window.setTimeout(() => { dragging.current = false; }, 100);
            }}>
            <button type="button" className="achievement-deck__image" tabIndex={active ? 0 : -1}
              aria-label={active ? `Expand ${event}, ${placement} screenshot` : `Select ${event}, ${placement}`}
              onClick={() => {
                if (dragging.current) return;
                if (active) openViewer();
                else {
                  setDirection(offset > 0 ? 1 : -1);
                  setSelected(index);
                  setProgressTick((tick) => tick + 1);
                  pauseTemporarily();
                }
              }}>
              <img src={siteAsset(`/discover/achievements/${image}`)} alt={active ? `${event} leaderboard showing Deckzee's ${placement} placement` : ''} draggable={false} loading="lazy" />
              {active && <span aria-hidden="true"><Maximize2 size={17} /></span>}
            </button>
          </motion.div>;
        })}
      </motion.div>
      <div className="achievement-deck__footer">
        <div className="achievement-deck__navigation" aria-label="Achievement navigation">
          <button type="button" onClick={() => navigate(-1, true)} aria-label="Previous achievement"><ArrowLeft size={20} /></button>
          <span className="achievement-deck__pager">
            <b>{String(selected + 1).padStart(2, '0')}</b>
            <i aria-hidden="true">
              {autoplay && (
                <motion.span
                  key={`${selected}-${progressTick}`}
                  className="achievement-deck__progress"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: AUTO_MS / 1000, ease: 'linear' }}
                />
              )}
            </i>
            {String(count).padStart(2, '0')}
          </span>
          <button type="button" onClick={() => navigate(1, true)} aria-label="Next achievement"><ArrowRight size={20} /></button>
        </div>
        <div className="achievement-deck__details" aria-live="polite" aria-atomic="true">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selected}
              initial={reducedMotion ? false : { opacity: 0, y: direction * 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: direction * -8, filter: 'blur(4px)' }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.38, ease: detailEase }}
            >
              <h3>{result.event}</h3>
              <p>
                <strong>{result.placement}</strong>
                <span aria-hidden="true">·</span>
                {money(result.prize)} earned
                <a href={`https://fortnitetracker.com/events/${result.leaderboard}`} aria-label={`View ${result.event}, ${result.placement} leaderboard`}>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
    <dialog className="achievement-lightbox" ref={dialog} onCancel={(event) => { event.preventDefault(); closeViewer(); }} onClick={(event) => { if (event.target === dialog.current) closeViewer(); }} onKeyDown={(event) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); navigate(event.key === 'ArrowLeft' ? -1 : 1, true); } }} aria-label={`${result.event} screenshot`}>
      <AnimatePresence onExitComplete={() => dialog.current?.close()}>
        {viewerOpen && <motion.div className="achievement-lightbox__content" initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 12 }} transition={reducedMotion ? { duration: 0 } : { duration: 0.28, ease: detailEase }}>
          <div className="achievement-lightbox__bar"><div><strong>{result.event}</strong><span>{result.placement} <span aria-hidden="true">·</span> {money(result.prize)} earned</span></div><button type="button" onClick={closeViewer} aria-label="Close screenshot"><X size={22} /></button></div>
          <div className="achievement-lightbox__image">
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.img key={selected} custom={direction} initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 35, scale: 0.985 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -35, scale: 0.985 }} transition={{ duration: reducedMotion ? 0 : 0.24, ease: 'easeOut' }} src={siteAsset(`/discover/achievements/${result.image}`)} alt={`${result.event} leaderboard showing Deckzee's ${result.placement} placement`} />
            </AnimatePresence>
          </div>
          <div className="achievement-lightbox__bottom"><span>{String(selected + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span><div><button type="button" onClick={() => navigate(-1, true)} aria-label="Previous achievement"><ArrowLeft size={20} /></button><button type="button" onClick={() => navigate(1, true)} aria-label="Next achievement"><ArrowRight size={20} /></button></div><a href={`https://fortnitetracker.com/events/${result.leaderboard}`}>View leaderboard <ArrowUpRight size={16} /></a></div>
        </motion.div>}
      </AnimatePresence>
    </dialog>
  </>;
}
