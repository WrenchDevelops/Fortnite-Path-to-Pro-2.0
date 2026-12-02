'use client';

import { LoaderCircle } from 'lucide-react';
import { clsx } from 'clsx';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { AnimatedStatusIcon } from '../motion/SettingsMotion';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'icon-only';
export type ButtonSize = 'small' | 'medium' | 'large';

type StyleProps = {
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
} & (
  | { variant?: Exclude<ButtonVariant, 'icon-only'> | 'quiet' }
  | { variant: 'icon-only'; 'aria-label': string }
);

type ButtonProps = StyleProps & (
  | (ComponentPropsWithoutRef<'button'> & { href?: never; loading?: boolean; success?: boolean })
  | (ComponentPropsWithoutRef<'a'> & { href: string; loading?: never; success?: never })
);

export function Button({
  variant = 'primary', size = 'medium', className, leadingIcon, trailingIcon,
  children, loading, success, ...props
}: ButtonProps) {
  const showSuccess = Boolean(success) && !loading;
  const classes = clsx(
    'ui-button type-button',
    `ui-button--${variant === 'quiet' ? 'ghost' : variant}`,
    `ui-button--${size}`,
    className,
  );

  const content = (
    <>
      {leadingIcon && <span className="ui-button__icon" aria-hidden="true">{leadingIcon}</span>}
      {children}
      {trailingIcon && <span className="ui-button__icon" aria-hidden="true">{trailingIcon}</span>}
    </>
  );

  if (props.href !== undefined) {
    return <a {...props} className={classes}>{content}</a>;
  }

  const blocksActivation = loading || props['aria-disabled'] === true || props['aria-disabled'] === 'true';

  return (
    <button
      type="button"
      {...props}
      className={classes}
      aria-busy={loading || props['aria-busy']}
      aria-disabled={loading || props['aria-disabled']}
      data-loading={loading || undefined}
      data-success={showSuccess || undefined}
      onClick={blocksActivation ? (event) => event.preventDefault() : props.onClick}
    >
      <span className="ui-button__content">{content}</span>
      {loading && <LoaderCircle className="icon ui-button__spinner" aria-hidden="true" />}
      {showSuccess && <span className="ui-button__success" aria-hidden="true"><AnimatedStatusIcon status="success" idle={null} /></span>}
    </button>
  );
}
