import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { FirebaseAnalytics } from '../components/firebase/FirebaseAnalytics';
import { ScrollbarBehavior } from '../components/scrollbar/ScrollbarBehavior';

export const metadata: Metadata = {
  title: { default: 'Path to Pro', template: '%s | Path to Pro' },
  description: 'Path to Pro is a competitive Fortnite learning platform.',
};

export const viewport: Viewport = { themeColor: '#0D0C12' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ScrollbarBehavior />
        <FirebaseAnalytics />
        {children}
      </body>
    </html>
  );
}
