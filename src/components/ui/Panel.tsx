import type { ComponentPropsWithoutRef } from 'react';

export function Panel({ className = '', ...props }: ComponentPropsWithoutRef<'section'>) {
  return <section {...props} className={`ui-panel ${className}`.trim()} />;
}
