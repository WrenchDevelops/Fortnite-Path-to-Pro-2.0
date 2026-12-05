'use client';

import { Check, Clock3, Link2, ShieldCheck, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../../../components/ui/Button';
import { acceptTrioInvite, authMessage, currentUser, onboardingDestination, rememberTrioInvite } from '../../../lib/account/client';
import './invite.css';

type Preview = { ownerName: string; expiresAt: number };

export default function TrioInvitePage() {
  const router = useRouter();
  const [token, setToken] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('token') || '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setToken(new URLSearchParams(window.location.search).get('token') || ''); }, []);
  useEffect(() => { rememberTrioInvite(token); }, [token]);
  useEffect(() => {
    if (!token) { setError('This invitation link is missing.'); setLoading(false); return; }
    setLoading(true);
    fetch(`/api/payments/trio-invite?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(async response => {
      const data = await response.json() as Preview & { message?: string };
      if (!response.ok) throw new Error(data.message || 'This invitation link is invalid or expired.');
      setPreview(data);
    }).catch(reason => setError(reason instanceof Error ? reason.message : 'This invitation link is invalid or expired.')).finally(() => setLoading(false));
  }, [token]);

  async function continueInvite() {
    setBusy(true); setError('');
    try {
      const user = currentUser();
      if (!user) { router.push(`/login?mode=create&invite=${encodeURIComponent(token)}`); return; }
      const destination = await onboardingDestination(token);
      if (destination.startsWith('/onboarding')) {
        router.push(destination);
        return;
      }
      await acceptTrioInvite(token);
      router.replace('/trio');
    } catch (reason) { setError(authMessage(reason)); setBusy(false); }
  }

  return <main className="trio-invite-page"><section className="trio-invite-card" aria-labelledby="trio-invite-title" aria-busy={loading || busy}><div className="trio-invite-icon"><Link2 aria-hidden="true" /></div><p className="trio-invite-eyebrow">Private trio invitation</p><h1 id="trio-invite-title">Drop into a trio with {preview?.ownerName || 'your friend'}.</h1><p className="trio-invite-copy">You’ve been invited to join a private three-player space. Create a free Path to Pro account to accept the invite and keep your own trio progress.</p><div className="trio-invite-points"><span><UsersRound aria-hidden="true" /> Your own trio dashboard</span><span><ShieldCheck aria-hidden="true" /> Shared masterclass access after lock-in</span><span><Check aria-hidden="true" /> No paid directory access included</span></div>{loading && <p className="trio-invite-expiry" role="status">Checking invitation…</p>}{preview && <p className="trio-invite-expiry"><Clock3 aria-hidden="true" /> Expires {new Date(preview.expiresAt).toLocaleString()}</p>}{error && <p className="trio-invite-error" role="alert">{error}</p>}<Button size="large" type="button" disabled={busy || loading || !preview} onClick={() => void continueInvite()}>{busy ? 'Opening invite…' : 'Accept invitation'}</Button><p className="trio-invite-footnote">Already have an account? You can sign in on the next screen.</p></section></main>;
}
