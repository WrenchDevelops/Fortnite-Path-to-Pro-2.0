'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useRef, useState, type ReactNode } from 'react';
import { settingsEase } from '../motion/settings-motion';

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  const reduced = useReducedMotion() === true;
  const [open, setOpen] = useState(false);
  const timer = useRef(0);

  function show(delay = 90) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), reduced ? 0 : delay);
  }

  function hide() {
    window.clearTimeout(timer.current);
    setOpen(false);
  }

  return (
    <span className="ui-tooltip" onMouseEnter={() => show()} onMouseLeave={hide} onFocus={() => show(0)} onBlur={hide}>
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            className="ui-tooltip__bubble"
            aria-hidden="true"
            initial={reduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{ duration: reduced ? 0 : 0.14, ease: settingsEase }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
