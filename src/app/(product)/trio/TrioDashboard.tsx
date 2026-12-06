'use client';

import { ArrowRight, Check, LockKeyhole, Plus, ShieldCheck, UserRound, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { currentUser } from '../../../lib/account/client';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../../lib/firebase-client';

type Member = { id: string; name: string; username: string; avatar: string };
type Trio = { id: string; role: 'owner' | 'member' | 'invited'; locked: boolean; memberCount: number; invitationCount: number; confirmationCount: number; confirmations: string[]; memberProfiles?: Member[] };

export function TrioDashboard() {
  const [trios, setTrios] = useState<Trio[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const user = currentUser();
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const response = await fetch('/api/payments/trio', { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load your trio.');
    setTrios((await response.json() as { trios: Trio[] }).trios);
    setLoading(false);
  }, []);
  useEffect(() => {
    try { return onAuthStateChanged(getAuth(getFirebaseWebApp()), user => { if (user) load().catch(() => { setLoading(false); setError('Could not load your trio.'); }); else { setTrios([]); setLoading(false); } }); }
    catch { return undefined; }
  }, [load]);
  async function confirm(trioId: string) {
    setBusy(true); setError(''); setMessage('');
    try {
      const user = currentUser();
      if (!user) throw new Error('Sign in to confirm your trio.');
      const response = await fetch('/api/payments/trio', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirm', trioId }) });
      const data = await response.json() as { message?: string; locked?: boolean };
      if (!response.ok) throw new Error(data.message || 'Could not confirm your trio.');
      await load();
      setMessage(data.locked ? 'Locked in. Your trio dashboard is ready.' : 'You are confirmed. Waiting for every teammate.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not confirm your trio.'); }
    finally { setBusy(false); }
  }
  const userId = currentUser()?.uid;
  const locked = trios.find(trio => trio.locked);
  const pending = trios.find(trio => !trio.locked && trio.role !== 'invited');
  if (loading) return <div className="app-page-frame trio-page" aria-busy="true"><div className="trio-page__scroll"><div className="trio-loading"><h1>Loading your trio…</h1></div></div></div>;
  if (!locked && !pending) {
    const user = currentUser();
    return <div className="app-page-frame trio-page trio-page--empty"><div className="trio-page__scroll"><section className="trio-empty" aria-labelledby="trio-empty-title">
      <div className="trio-empty__copy"><h1 id="trio-empty-title">Build your trio.</h1><p>Find teammates who fit your goals, then bring them together here.</p><Button href="/players" trailingIcon={<ArrowRight size={17} />}>Find players</Button></div>
      <ul className="trio-slots" aria-label="Trio roster: you and two open teammate slots">
        <li className="trio-slot"><span className="trio-slot__avatar">{user?.photoURL ? <img src={user.photoURL} alt="" /> : user?.displayName ? user.displayName.slice(0, 1).toUpperCase() : <UserRound size={26} aria-hidden="true" />}</span><strong>{user?.displayName || 'You'}</strong><small>Captain</small></li>
        <li className="trio-slot is-open"><span className="trio-slot__avatar"><Plus size={24} aria-hidden="true" /></span><strong>Teammate</strong><small>Open spot</small></li>
        <li className="trio-slot is-open"><span className="trio-slot__avatar"><Plus size={24} aria-hidden="true" /></span><strong>Teammate</strong><small>Open spot</small></li>
      </ul>
    </section></div></div>;
  }
  const trio = locked || pending!;
  const members = trio.memberProfiles || [];
  return <div className="app-page-frame trio-page"><div className="trio-page__scroll">
    <header className="trio-hero"><div><p className="trio-eyebrow">{locked ? 'Locked trio dashboard' : 'Trio lock-in'}</p><h1>{locked ? 'Your trio is locked.' : 'Lock in your trio.'}</h1><p>{locked ? 'One roster, shared progress, and a clear place to regroup before the next drop.' : 'Three accepted players. Three confirmations. Then the team is official.'}</p><Button href="/trio/manage" variant="secondary" trailingIcon={<ArrowRight size={17} />}>Manage trio</Button></div><div className={`trio-lock-mark${locked ? ' is-locked' : ''}`} aria-label={locked ? 'Trio locked' : 'Waiting for confirmations'}>{locked ? <LockKeyhole aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}<span>{locked ? 'Official' : `${trio.confirmationCount}/3 confirmed`}</span></div></header>
    <section className="trio-roster" aria-labelledby="trio-roster-title"><div className="trio-section-heading"><div><p className="trio-eyebrow">The roster</p><h2 id="trio-roster-title">Three players, one call</h2></div><span className="trio-count">{trio.memberCount}/3 accepted</span></div><div className="trio-member-grid">{members.map(member => { const confirmed = trio.confirmations.includes(member.id); return <article className={`trio-member${confirmed ? ' is-confirmed' : ''}`} key={member.id}><div className="trio-avatar">{member.avatar ? <img src={member.avatar} alt="" /> : member.name.slice(0, 1).toUpperCase()}</div><div className="trio-member__copy"><strong>{member.name}</strong><span>{member.username ? `@${member.username}` : 'Teammate'}</span></div><span className="trio-member__status">{confirmed ? <><Check size={15} aria-hidden="true" /> Confirmed</> : 'Awaiting confirmation'}</span></article>; })}</div>{!locked && trio.memberCount === 3 && trio.invitationCount === 0 && <div className="trio-confirm-bar"><p><strong>Ready to lock?</strong> Everyone on the roster must confirm from their own account.</p><Button type="button" disabled={busy || trio.confirmations.includes(userId || '')} onClick={() => confirm(trio.id)} leadingIcon={<ShieldCheck />}>{trio.confirmations.includes(userId || '') ? 'You confirmed' : 'Confirm lock-in'}</Button></div>}</section>
    {locked && <section className="trio-dashboard-grid"><article><p className="trio-eyebrow">Shared access</p><h2>Masterclass progress</h2><p>Your team can now learn together. Pick up where any teammate left off and keep the momentum visible.</p><Button href="/discover" variant="secondary">Explore masterclasses</Button></article><article><p className="trio-eyebrow">Team status</p><h2>All systems go</h2><dl><div><dt>Roster</dt><dd>3 players</dd></div><div><dt>Confirmation</dt><dd>Everyone confirmed</dd></div><div><dt>Access</dt><dd>Shared</dd></div></dl></article></section>}
    {message && <p className="trio-feedback" role="status">{message}</p>}{error && <p className="trio-feedback is-error" role="alert">{error}</p>}
  </div></div>;
}
