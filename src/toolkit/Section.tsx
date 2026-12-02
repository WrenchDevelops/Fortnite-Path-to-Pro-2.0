import type { ReactNode } from 'react';

export function Section({ id, title, description, children }: {
  id: string; title: string; description: string; children: ReactNode;
}) {
  return (
    <section className="kit-section" id={id} aria-labelledby={`${id}-heading`}>
      <header className="kit-header">
        <h1 className="type-display" id={`${id}-heading`}>{title}</h1>
        <p className="type-body">{description}</p>
      </header>
      <div className="kit-section__content">{children}</div>
    </section>
  );
}
