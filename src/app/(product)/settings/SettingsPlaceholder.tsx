'use client';

import { AnimatedSection } from '../../../components/motion/SettingsMotion';

export function SettingsPlaceholder({ title }: { title: string }) {
  return (
    <div className="settings-empty">
      <AnimatedSection heading><h2>{title}</h2></AnimatedSection>
      <AnimatedSection><p>This settings page is being prepared. No account changes are available here yet.</p></AnimatedSection>
    </div>
  );
}
