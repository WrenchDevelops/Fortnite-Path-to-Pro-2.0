'use client';

import type { ComponentPropsWithoutRef } from 'react';
import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, useReducedMotion } from 'motion/react';
import { useFieldAttributes } from './Field';
import { toggleSpring } from '../motion/settings-motion';

type ChoiceProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'role'> & { label: string; error?: string };

function Choice({ label, error, className, variant, ...props }: ChoiceProps & { variant: 'checkbox' | 'switch' }) {
  const { control, errorId } = useFieldAttributes({ error, ...props });

  return (
    <div className={clsx('ui-choice', `ui-choice--${variant}`, className)}>
      <label className="ui-choice__label" htmlFor={control.id}>
        <input {...props} {...control} className="ui-choice__input" type="checkbox"
          role={variant === 'switch' ? 'switch' : undefined} />
        <span className="ui-choice__indicator" aria-hidden="true">
          {variant === 'checkbox' && <Check className="icon icon--small" />}
          {variant === 'switch' && <SwitchThumb />}
        </span>
        <span className="type-label">{label}</span>
      </label>
      {error && <p className="ui-field__error type-caption" id={errorId}>{error}</p>}
    </div>
  );
}

export function Checkbox(props: ChoiceProps) {
  return <Choice {...props} variant="checkbox" />;
}

export function ToggleSwitch(props: ChoiceProps) {
  return <Choice {...props} variant="switch" />;
}

function SwitchThumb() {
  const reduced = useReducedMotion() === true;
  return <motion.span className="ui-choice__thumb" layout={reduced ? false : true} transition={reduced ? { duration: 0 } : toggleSpring} />;
}
