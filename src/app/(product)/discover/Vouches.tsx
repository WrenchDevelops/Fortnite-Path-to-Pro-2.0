'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { vouches } from './discovery-content';

const pauseMs = 4000;
const copies = [0, 1, 2];

function QuoteMark() {
  return (
    <svg className="vouches__mark" xmlns="http://www.w3.org/2000/svg" width="39" height="34" fill="none" viewBox="0 0 39 34" aria-hidden="true">
      <path
        fill="currentColor"
        d="M.407 22.955c0 5.934 4.02 10.813 8.946 10.813 4.798 0 8.298-3.693 8.298-8.44 0-5.143-4.408-8.571-10.113-8.967C8.964 12.01 11.688 7 17.003.933L16.095.01C5.723 6.076.407 15.306.407 22.955m20.486 0c0 5.934 4.148 10.813 8.946 10.813 4.797 0 8.298-3.693 8.298-8.44 0-5.143-4.279-8.571-10.113-8.967C29.579 12.01 32.172 7 37.488.933L36.581.01C26.208 6.076 20.893 15.306 20.893 22.955"
      />
    </svg>
  );
}

function VerifiedMark() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 1.2 10.2 5l4.3.8-3 3.2.6 4.4L8 11.4 4 13.4l.6-4.4-3-3.2L5.8 5 8 1.2Z"
      />
    </svg>
  );
}

export function Vouches() {
  const count = vouches.length;
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const [index, setIndex] = useState<number>(count);
  const [width, setWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [instant, setInstant] = useState(false);
  const [settled, setSettled] = useState(0);
  const ignoreClick = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const measure = () => {
      const slide = node.querySelector<HTMLElement>('.vouches__slide');
      setWidth(slide?.getBoundingClientRect().width ?? 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const slide = node.querySelector('.vouches__slide');
    if (slide) observer.observe(slide);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!instant) return;
    const frame = requestAnimationFrame(() => {
      setInstant(false);
      setSettled((value) => value + 1);
    });
    return () => cancelAnimationFrame(frame);
  }, [instant]);

  useEffect(() => {
    if (paused || dragging || reduced || instant) return;
    const timer = window.setTimeout(() => setIndex((current) => current + 1), pauseMs);
    return () => window.clearTimeout(timer);
  }, [dragging, index, instant, paused, reduced, settled]);

  function normalize(current: number) {
    if (current >= count * 2) return current - count;
    if (current < count) return current + count;
    return current;
  }

  useEffect(() => {
    if (!reduced || (index >= count && index < count * 2)) return;
    setIndex(normalize(index));
  }, [count, index, reduced]);

  function finishMove(event: React.TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform') return;
    setIndex((current) => normalize(current));
    setInstant(true);
  }

  function step(direction: number) {
    setInstant(false);
    setIndex((current) => current + direction);
  }

  return (
    <section
      className="vouches"
      aria-labelledby="discover-vouches-title"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="vouches__head">
        <h2 id="discover-vouches-title">Vouches</h2>
        <div className="vouches__controls">
          <button type="button" aria-label="Previous vouch" onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" aria-label="Next vouch" onClick={() => step(1)}><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>
      <div
        className="vouches__viewport"
        ref={viewport}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, moved: false };
          setDragging(true);
          if (event.currentTarget.setPointerCapture) {
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is unavailable for this event. */ }
          }
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const delta = event.clientX - drag.current.x;
          if (Math.abs(delta) > 6) drag.current.moved = true;
          setOffset(delta);
        }}
        onPointerUp={(event) => {
          if (!drag.current) return;
          const delta = event.clientX - drag.current.x;
          const moved = drag.current.moved;
          drag.current = null;
          setDragging(false);
          setOffset(0);
          if (moved) ignoreClick.current = true;
          if (Math.abs(delta) > Math.min(72, width * 0.16 || 72)) step(delta < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
          setOffset(0);
        }}
        onClickCapture={(event) => {
          if (!ignoreClick.current) return;
          ignoreClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div
          className="vouches__track"
          data-instant={instant || dragging || reduced || undefined}
          onTransitionEnd={finishMove}
          style={{ transform: `translate3d(${-index * width + offset}px, 0, 0)` }}
        >
          {copies.flatMap((copy) => vouches.map((vouch) => (
            <article className="vouches__slide" key={`${copy}-${vouch.name}`} aria-hidden={copy === 1 ? undefined : true}>
              <div className="vouches__body">
                <QuoteMark />
                <blockquote>{vouch.quote}</blockquote>
              </div>
              <a className="vouches__player" href={vouch.href} target="_blank" rel="noreferrer" tabIndex={copy === 1 ? undefined : -1}>
                <img src={vouch.src} alt="" width={40} height={40} />
                <span className="vouches__meta">
                  <span className="vouches__name">
                    <strong>{vouch.name}</strong>
                    <span className="vouches__badge" aria-label="Verified">
                      <VerifiedMark />
                    </span>
                  </span>
                  <span className="vouches__role">{vouch.role}</span>
                </span>
              </a>
            </article>
          )))}
        </div>
      </div>
    </section>
  );
}

