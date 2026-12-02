'use client';

import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { authEase } from '../../../components/auth/auth-motion';

export default function CatalogTemplate({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.div
      className="catalog__stage"
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.24, ease: authEase }}
    >
      {children}
    </motion.div>
  );
}
