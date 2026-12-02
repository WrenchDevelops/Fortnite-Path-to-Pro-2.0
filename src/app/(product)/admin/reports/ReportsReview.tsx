'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ExternalLink, ShieldBan } from 'lucide-react';
import { onAuthStateChanged, getAuth, type User } from 'firebase/auth';
import { Button } from '../../../../components/ui/Button';
import { Select } from '../../../../components/ui/Select';
import { getFirebaseWebApp } from '../../../../lib/firebase-client';
import type { AdminReport, ReportStatus } from '../../../../lib/chat/reports';

type Filter = ReportStatus | 'all';
type CategoryFilter = 'all' | 'inaccurate_pr';

async function authHeaders(user: User, forceRefresh = false) {
  const token = await user.getIdToken(forceRefresh);
  if (!token) throw new Error('You need to be signed in.');
  return { Authorization: `Bearer ${token}` };
}

function formatTime(value: number) {
  if (!value) return 'Unknown time';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(value);
}

export function ReportsReview() {
  const searchParams = useSearchParams();
  const designPreview = process.env.NODE_ENV !== 'production' && searchParams.get('preview') === '1';
  const initialCategory = searchParams.get('category') === 'inaccurate_pr' ? 'inaccurate_pr' : 'all';
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [filter, setFilter] = useState<Filter>('open');
  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [accessError, setAccessError] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(designPreview);
  const [busyId, setBusyId] = useState('');
  const [evidenceUrls, setEvidenceUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      return onAuthStateChanged(getAuth(getFirebaseWebApp()), (next) => {
        setUser(next);
        setAuthReady(true);
      }, () => {
        setUser(null);
        setAuthReady(true);
      });
    } catch {
      setAuthReady(true);
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (designPreview) {
      setReports([{
        id: 'preview',
        category: 'inaccurate_pr',
        categoryLabel: 'Inaccurate PR',
        reason: 'Profile claims 50K PR but tracker shows under 5K.',
        evidenceKeys: [],
        evidenceUrl: 'https://fortnitetracker.com/profile/kbm/example',
        status: 'open',
        createdAt: Date.now(),
        reporter: { uid: 'a', username: 'reporter', displayName: 'Reporter' },
        reported: {
          uid: 'b',
          username: 'player',
          displayName: 'Player',
          powerRanking: '50,000',
          trackerUrl: 'https://fortnitetracker.com/profile/kbm/example',
          trioFinderRestricted: false,
          profileHref: '/@player',
        },
      }]);
      setReady(true);
      return;
    }
    if (!authReady) return;
    if (!user) {
      setAccessError('Sign in with an administrator account to review reports.');
      setReady(true);
      return;
    }
    const controller = new AbortController();
    void (async () => {
      setReady(false);
      setAccessError('');
      setError('');
      try {
        let headers = await authHeaders(user);
        const query = `status=${encodeURIComponent(filter)}&category=${encodeURIComponent(category)}`;
        let response = await fetch(`/api/admin/reports?${query}`, { headers, cache: 'no-store', signal: controller.signal });
        if (response.status === 401) {
          headers = await authHeaders(user, true);
          response = await fetch(`/api/admin/reports?${query}`, { headers, cache: 'no-store', signal: controller.signal });
        }
        if (response.status === 403) {
          setAccessError('Only administrators can review player reports.');
          setReports([]);
          return;
        }
        if (!response.ok) throw new Error('Reports could not be loaded right now.');
        const body = await response.json() as { reports?: AdminReport[] };
        setReports(Array.isArray(body.reports) ? body.reports : []);
      } catch (reason) {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Reports could not be loaded right now.');
        setReports([]);
      } finally {
        if (!controller.signal.aborted) setReady(true);
      }
    })();
    return () => controller.abort();
  }, [authReady, category, designPreview, filter, user]);

  useEffect(() => {
    if (!user || designPreview) return;
    const keys = reports.flatMap((report) => report.evidenceKeys.map((key) => ({ reportId: report.id, key })));
    if (!keys.length) return;
    const controller = new AbortController();
    const created: string[] = [];
    void (async () => {
      try {
        const headers = await authHeaders(user);
        const entries = await Promise.all(keys.map(async (item) => {
          try {
            const response = await fetch(`/api/admin/reports/evidence?key=${encodeURIComponent(item.key)}`, { headers, cache: 'no-store', signal: controller.signal });
            if (!response.ok) return null;
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            created.push(url);
            return [item.key, url] as const;
          } catch {
            return null;
          }
        }));
        if (controller.signal.aborted) return;
        setEvidenceUrls(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry))));
      } catch {
        if (!controller.signal.aborted) setEvidenceUrls({});
      }
    })();
    return () => {
      controller.abort();
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [designPreview, reports, user]);

  async function patchReport(id: string, body: { status?: ReportStatus; action?: 'restrict' }) {
    if (!user || designPreview) return;
    setBusyId(id);
    setError('');
    try {
      let headers = await authHeaders(user);
      let response = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      });
      if (response.status === 401) {
        headers = await authHeaders(user, true);
        response = await fetch('/api/admin/reports', {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, ...body }),
        });
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error || 'Could not update this report.');
      }
      const nextStatus = body.action === 'restrict' ? 'resolved' : body.status;
      setReports((current) => filter === 'all' || filter === nextStatus
        ? current.map((report) => report.id === id
          ? {
              ...report,
              status: nextStatus || report.status,
              resolution: body.action === 'restrict' ? 'trio_finder_restricted' : report.resolution,
              reported: body.action === 'restrict'
                ? { ...report.reported, trioFinderRestricted: true }
                : report.reported,
            }
          : report)
        : current.filter((report) => report.id !== id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this report.');
    } finally {
      setBusyId('');
    }
  }

  if (!authReady || !ready) {
    return <div className="admin-reports__loading"><p>Loading reports…</p></div>;
  }

  if (accessError) {
    return <p className="admin-reports__error" role="alert">{accessError}</p>;
  }

  return (
    <div className="admin-reports__panel">
      <div className="admin-reports__toolbar">
        <Select label="Status" value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
          <option value="all">All</option>
        </Select>
        <Select label="Category" value={category} onValueChange={(value) => setCategory(value as CategoryFilter)}>
          <option value="all">All categories</option>
          <option value="inaccurate_pr">PR fraud only</option>
        </Select>
      </div>
      {error ? <p className="admin-reports__error" role="alert">{error}</p> : null}
      {!reports.length ? <p className="admin-reports__empty">No reports in this view.</p> : (
        <ul className="admin-reports__list">
          {reports.map((report) => {
            const prFraud = report.category === 'inaccurate_pr';
            return (
              <li key={report.id} className="admin-reports__card">
                <div className="admin-reports__card-top">
                  <div>
                    <p className="admin-reports__eyebrow">{report.categoryLabel} · {report.status}</p>
                    <h2>@{report.reported.username}</h2>
                    <p>Reported by @{report.reporter.username} · {formatTime(report.createdAt)}</p>
                  </div>
                  <div className="admin-reports__actions">
                    {report.reported.profileHref ? (
                      <Button href={report.reported.profileHref} size="small" variant="ghost" leadingIcon={<ExternalLink />}>
                        Profile
                      </Button>
                    ) : null}
                    {prFraud && report.status === 'open' ? (
                      <Button
                        size="small"
                        leadingIcon={<ShieldBan />}
                        loading={busyId === report.id}
                        onClick={() => void patchReport(report.id, { action: 'restrict' })}
                      >
                        Confirm PR fraud · restrict Trio Finder
                      </Button>
                    ) : null}
                    {report.status !== 'resolved' && !(prFraud && report.status === 'open') ? (
                      <Button size="small" loading={busyId === report.id} onClick={() => void patchReport(report.id, { status: 'resolved' })}>
                        Resolve
                      </Button>
                    ) : null}
                    {report.status !== 'dismissed' ? (
                      <Button size="small" variant="secondary" loading={busyId === report.id} onClick={() => void patchReport(report.id, { status: 'dismissed' })}>
                        Dismiss
                      </Button>
                    ) : null}
                    {report.status !== 'open' ? (
                      <Button size="small" variant="ghost" loading={busyId === report.id} onClick={() => void patchReport(report.id, { status: 'open' })}>
                        Reopen
                      </Button>
                    ) : null}
                  </div>
                </div>

                {prFraud ? (
                  <dl className="admin-reports__facts">
                    <div>
                      <dt>Listed PR</dt>
                      <dd>{report.reported.powerRanking || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt>Profile tracker</dt>
                      <dd>
                        {report.reported.trackerUrl
                          ? <a href={report.reported.trackerUrl} target="_blank" rel="noopener noreferrer">{report.reported.trackerUrl}</a>
                          : 'Not provided'}
                      </dd>
                    </div>
                    <div>
                      <dt>Trio Finder</dt>
                      <dd>{report.reported.trioFinderRestricted ? 'Restricted' : 'Eligible'}</dd>
                    </div>
                  </dl>
                ) : null}

                <p className="admin-reports__reason">{report.reason}</p>
                {report.evidenceUrl ? (
                  <p>
                    <a href={report.evidenceUrl} target="_blank" rel="noopener noreferrer">
                      Fortnite Tracker evidence ↗
                    </a>
                  </p>
                ) : null}
                {report.evidenceKeys.length ? (
                  <div className="admin-reports__evidence" aria-label="Screenshot evidence">
                    {report.evidenceKeys.map((key) => (
                      evidenceUrls[key]
                        ? <a key={key} href={evidenceUrls[key]} target="_blank" rel="noopener noreferrer"><img src={evidenceUrls[key]} alt="Report evidence screenshot" /></a>
                        : <p key={key} className="admin-reports__help">Loading evidence…</p>
                    ))}
                  </div>
                ) : null}
                {report.resolution === 'trio_finder_restricted' ? (
                  <p className="admin-reports__help">Confirmed. Player is permanently hidden from Trio Finder. Purchased content is unchanged.</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
