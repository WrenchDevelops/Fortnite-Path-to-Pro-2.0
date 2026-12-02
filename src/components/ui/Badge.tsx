import type { ComponentPropsWithoutRef } from 'react';

type BadgeProps = ComponentPropsWithoutRef<'span'> & {
  variant?: 'outline' | 'neutral' | 'accent' | 'error';
};

export function Badge({ variant = 'neutral', className = '', ...props }: BadgeProps) {
  return <span {...props} className={`ui-badge ui-badge--${variant} ${className}`.trim()} />;
}
