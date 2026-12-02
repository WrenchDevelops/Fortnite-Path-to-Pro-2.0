import type { ComponentPropsWithoutRef } from 'react';

export function Card({ className = '', ...props }: ComponentPropsWithoutRef<'article'>) {
  return <article {...props} className={`ui-card ${className}`.trim()} />;
}
