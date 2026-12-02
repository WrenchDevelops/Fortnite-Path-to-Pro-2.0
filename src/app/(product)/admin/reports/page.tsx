import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ReportsReview } from './ReportsReview';
import './admin-reports.css';

export const metadata: Metadata = {
  title: 'Player reports',
  robots: { index: false, follow: false },
};

export default function AdminReportsPage() {
  return (
    <section className="app-page-frame admin-reports" aria-labelledby="admin-reports-title">
      <div className="admin-reports__inner">
        <div className="admin-reports__intro">
          <h1 id="admin-reports-title">Player reports</h1>
          <p>
            Review reported players and PR fraud evidence. Confirming inaccurate PR permanently restricts
            Trio Finder for that player without affecting purchased masterclasses.
          </p>
        </div>
        <Suspense fallback={<div className="admin-reports__loading"><p>Checking access…</p></div>}>
          <ReportsReview />
        </Suspense>
      </div>
    </section>
  );
}
