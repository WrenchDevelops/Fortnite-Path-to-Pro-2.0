'use client';

import { Compass } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DiscoverAccountActions } from './DiscoverAccountActions';

const SOLID_AFTER = 12;

export function DiscoverBar() {
  const ref = useRef<HTMLElement>(null);
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const scroller = bar.closest('.discover__scroll');
    if (!(scroller instanceof HTMLElement)) return;

    const update = () => {
      setSolid(scroller.scrollTop > SOLID_AFTER);
    };

    update();
    scroller.addEventListener('scroll', update, { passive: true });
    return () => scroller.removeEventListener('scroll', update);
  }, []);

  return (
    <header ref={ref} className="discover__bar" data-solid={solid ? 'true' : undefined}>
      <h1 className="discover__title" id="discover-title">
        <Compass className="discover__title-icon" size={26} stroke="url(#discover-title-icon-gradient)" aria-hidden="true">
          <defs>
            <linearGradient id="discover-title-icon-gradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e8b4d0" />
              <stop offset="100%" stopColor="#f5e8b0" />
            </linearGradient>
          </defs>
        </Compass>
        Discovery
      </h1>
      <DiscoverAccountActions />
    </header>
  );
}
