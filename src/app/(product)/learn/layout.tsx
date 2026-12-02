import type { ReactNode } from 'react';
import '../../../components/learn/learn.css';

export default function LearnLayout({ children }: { children: ReactNode }) {
  return <section className="app-page-frame">{children}</section>;
}
