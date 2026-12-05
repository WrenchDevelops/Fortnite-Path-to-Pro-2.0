'use client';

import { clsx } from 'clsx';
import { AnimatePresence, motion, usePresence, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  headingVariants,
  iconSpring,
  navSpring,
  pageVariants,
  pageVariantsReduced,
  sectionVariants,
  settingsEase,
} from './settings-motion';

export function SettingsPageTransition({ children, direction = 1 }: { children: ReactNode; direction?: 1 | -1 }) {
  const reduced = useReducedMotion() === true;
  const [present, safeToRemove] = usePresence();
  const remove = useRef(safeToRemove);
  remove.current = safeToRemove;
  useEffect(() => {
    if (present) return;
    const timer = window.setTimeout(() => remove.current?.(), reduced ? 0 : 120);
    return () => window.clearTimeout(timer);
  }, [present, reduced]);
  return (
    <motion.div
      className="settings-page settings-content"
      initial={reduced ? false : { opacity: 0, x: direction * 18 }}
      animate={{ opacity: 1, x: 0, transition: { duration: reduced ? 0 : 0.2, ease: settingsEase } }}
      exit={reduced ? { opacity: 1, x: 0, transition: { duration: 0 } } : { opacity: 0, x: direction * -14, transition: { duration: 0.12, ease: settingsEase } }}
    >
      {children}
    </motion.div>
  );
}

export function StaggeredContent({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.div className={className} variants={reduced ? pageVariantsReduced : pageVariants} initial={false} animate="show">
      {children}
    </motion.div>
  );
}

export function AnimatedSection({
  heading = false,
  className,
  children,
}: {
  heading?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const variants = heading ? headingVariants : sectionVariants;

  if (heading) {
    return (
      <div className={clsx('settings-mask', className)}>
        <motion.div variants={variants}>{children}</motion.div>
      </div>
    );
  }

  return <motion.div className={clsx('settings-reveal', className)} variants={variants}>{children}</motion.div>;
}

export function AnimatedNavigationHighlight({ layoutId, className }: { layoutId: string; className: string }) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.span
      layoutId={layoutId}
      className={className}
      aria-hidden="true"
      transition={reduced ? { duration: 0 } : navSpring}
    />
  );
}

export function AnimatedStatusIcon({
  status,
  idle,
  success,
  className,
}: {
  status: 'idle' | 'success';
  idle: ReactNode;
  success?: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion() === true;
  return (
    <span className={clsx('ui-status-icon', className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={status}
          initial={reduced ? false : { opacity: 0, scale: 0.72 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.72 }}
          transition={reduced ? { duration: 0 } : iconSpring}
        >
          {status === 'success' ? (success ?? <DrawnCheck />) : idle}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function DrawnCheck() {
  const reduced = useReducedMotion() === true;
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <motion.path
        d="M5 10.2 8.4 13.5 15 6.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduced ? 0 : 0.22, ease: settingsEase }}
      />
    </svg>
  );
}

export function SaveFeedback({
  dirty,
  message,
  toast,
  toastKey,
}: {
  dirty: boolean;
  message: string;
  toast: string;
  toastKey: number;
}) {
  const reduced = useReducedMotion() === true;
  const [mounted, setMounted] = useState(false);
  const showBar = dirty && !message;
  useEffect(() => setMounted(true), []);
  const toastNode = (
    <AnimatePresence>
      {toastKey > 0 && (
        <motion.p
          key={toastKey}
          className="settings-save-toast"
          role="status"
          initial={reduced ? false : { opacity: 0, y: 96 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 96 }}
          transition={{ duration: reduced ? 0 : 0.42, ease: settingsEase }}
        >
          <AnimatedStatusIcon status="success" idle={null} />
          <span>{toast}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
  return (
    <>
      {message && <p className="settings-inline-note" aria-live="polite">{message}</p>}
      <AnimatePresence initial={false}>
        {showBar && (
          <motion.div
            className="settings-unsaved"
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: reduced ? 0 : 0.2, ease: settingsEase }}
          >
            <span>Unsaved changes</span>
          </motion.div>
        )}
      </AnimatePresence>
      {mounted && createPortal(toastNode, document.body)}
    </>
  );
}

export function SettingsToast({
  message,
  tone = 'success',
  toastKey = 0,
}: {
  message: string;
  tone?: 'success' | 'error';
  toastKey?: number;
}) {
  const reduced = useReducedMotion() === true;
  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    setDismissed(false);
    if (!message) return;
    const timer = window.setTimeout(() => setDismissed(true), tone === 'error' ? 5000 : 3500);
    return () => window.clearTimeout(timer);
  }, [message, tone, toastKey]);
  if (!mounted) return null;
  const toastNode = (
    <AnimatePresence>
      {message && !dismissed && (
        <motion.p
          key={`${tone}-${toastKey}-${message}`}
          className={clsx('settings-save-toast', tone === 'error' && 'settings-save-toast--error')}
          role={tone === 'error' ? 'alert' : 'status'}
          initial={reduced ? false : { opacity: 0, y: 96 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 96 }}
          transition={{ duration: reduced ? 0 : 0.42, ease: settingsEase }}
        >
          <span aria-hidden="true">{tone === 'error' ? '!' : '✓'}</span>
          <span>{message}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
  return createPortal(toastNode, document.body);
}

export function SkeletonCrossfade({
  loading,
  skeleton,
  children,
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  const reduced = useReducedMotion() === true;
  return (
    <AnimatePresence mode="wait" initial={false}>
      {loading ? (
        <motion.div key="skeleton" exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.16 }}>
          {skeleton}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.2, ease: settingsEase }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function useDeferredPending(pending: boolean, delay = 180) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(timer);
  }, [pending, delay]);
  return pending && visible;
}
