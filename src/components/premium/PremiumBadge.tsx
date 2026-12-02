import { Sparkles } from 'lucide-react';
import type { ComponentPropsWithoutRef } from 'react';
import './premium-badge.css';

type PremiumBadgeProps = ComponentPropsWithoutRef<'span'> & {
  size?: 'small' | 'medium';
};

export function PremiumBadge({ size = 'small', className = '', ...props }: PremiumBadgeProps) {
  return (
    <span
      {...props}
      className={`premium-badge premium-badge--${size} ${className}`.trim()}
      title={props.title ?? 'Path to Pro Premium'}
    >
      <Sparkles aria-hidden="true" />
      <span>Premium</span>
    </span>
  );
}
