'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export function MasterclassRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stick, setStick] = useState(false);

  useEffect(() => {
    const node = ref.current;
    const scroller = node?.closest('.catalog__body');
    if (!node || !(scroller instanceof HTMLElement)) return;
    const measure = () => {
      const wide = node.getBoundingClientRect().width > 280;
      setStick(wide && node.scrollHeight + 24 < scroller.clientHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref} className={stick ? 'mc-rail mc-rail--sticky' : 'mc-rail'}>{children}</div>;
}
