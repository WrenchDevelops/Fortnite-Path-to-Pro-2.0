'use client';

import { useId } from 'react';
import type { AriaAttributes, ReactNode } from 'react';
import { clsx } from 'clsx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { settingsEase } from '../motion/settings-motion';

type FieldAttributes = Pick<AriaAttributes, 'aria-describedby' | 'aria-invalid'> & {
  id?: string;
  error?: string;
};

export function useFieldAttributes({ id, error, 'aria-describedby': describedBy, 'aria-invalid': invalid }: FieldAttributes) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const errorId = `${controlId}-error`;
  return {
    errorId,
    control: {
      id: controlId,
      'aria-describedby': [describedBy, error && errorId].filter(Boolean).join(' ') || undefined,
      'aria-invalid': error ? true : invalid,
    },
  };
}

type FieldProps = FieldAttributes & {
  label: string;
  className?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  action?: ReactNode;
  children: (control: ReturnType<typeof useFieldAttributes>['control']) => ReactNode;
};

export function Field({ label, error, className, leading, trailing, action, children, ...attributes }: FieldProps) {
  const { control, errorId } = useFieldAttributes({ error, ...attributes });
  const reduced = useReducedMotion() === true;

  return (
    <div className={clsx('ui-field', className)}>
      <label className="type-label" htmlFor={control.id}>{label}</label>
      <div className={clsx('ui-field__box', {
        'ui-field__box--leading': leading,
        'ui-field__box--trailing': trailing,
        'ui-field__box--action': action,
      })}>
        {children(control)}
        {leading && <span className="ui-field__icon ui-field__icon--leading" aria-hidden="true">{leading}</span>}
        {trailing && <span className="ui-field__icon ui-field__icon--trailing" aria-hidden="true">{trailing}</span>}
        {action}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            className="ui-field__error type-caption"
            id={errorId}
            initial={reduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: reduced ? 0 : 0.16, ease: settingsEase }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
