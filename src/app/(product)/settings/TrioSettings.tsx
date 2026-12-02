'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Clock3, Copy, Link2, UserRound, UsersRound } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { currentUser } from '../../../lib/account/client';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../../lib/firebase-client';

type Invitation = { uid: string; createdAt: number; expiresAt: number };
type Trio = { id: string; role: 'owner' | 'member' | 'invited'; locked: boolean; memberCount: number; invitationCount: number; members: string[]; invitations: Invitation[] };

function countdown(expiresAt: number, now: number) {
  const remaining = Math.max(0, expiresAt - now);
  const hours = Math.floor(remaining / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  return hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`;
}

export function TrioSettings() {
  const [trios, setTrios] = useState<Trio[]>([]);
  const [username, setUsername] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const load = useCallback(async () => {
    const user = currentUser();
    if (!user) return;
    const response = await fetch('/api/payments/trio', { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load your trios.');
    const data = await response.json() as { trios: Trio[] };
    setTrios(data.trios);
  }, []);
  useEffect(() => {
    try { return onAuthStateChanged(getAuth(getFirebaseWebApp()), user => { if (user) load().catch(() => setError('Could not load your trios.')); else setTrios([]); }); }
    catch { return undefined; }
  }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (trios.some((trio) => trio.invitations.some((invitation) => invitation.expiresAt <= now))) load().catch(() => undefined);
  }, [load, now, trios]);

  async function action(actionName: string, trioId?: string) {
    setBusy(true); setError(''); setMessage('');
    try {
      const user = currentUser();
      if (!user) throw new Error('Sign in to manage your trio.');
      const response = await fetch('/api/payments/trio', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: actionName, trioId, ...(actionName === 'invite' ? { username } : {}) }) });
      const data = await response.json() as { message?: string; inviteToken?: string };
      if (!response.ok) throw new Error(data.message || 'Could not update your trio.');
      if (actionName === 'invite') setUsername('');
      if (actionName === 'create-link' && data.inviteToken) setInviteUrl(`${window.location.origin}/trio/invite?token=${encodeURIComponent(data.inviteToken)}`);
      await load();
      setMessage(actionName === 'leave' ? 'You left the trio. Shared access has ended.' : 'Trio updated.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update your trio.'); }
    finally { setBusy(false); }
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const currentUid = useMemo(() => currentUser()?.uid || '', [trios]);
  return <section className="settings-surface settings-trio" aria-labelledby="trio-settings-title">
    <div className="settings-trio__heading"><div><h3 id="trio-settings-title">Pending trio roster</h3><p>Reserve a spot for up to two eligible teammates. Invitations expire after 48 hours and release their slot automatically.</p></div><UsersRound size={22} aria-hidden="true" /></div>
    {!trios.length && <div className="settings-trio__empty"><p>Start with your slot reserved.</p><Button type="button" variant="secondary" disabled={busy} onClick={() => action('create')}>Create a trio</Button></div>}
    {trios.map((trio) => {
      const occupied = trio.memberCount + trio.invitationCount;
      const openSlots = Math.max(0, 3 - occupied);
      return <article key={trio.id} className="settings-trio__card">
        <div className="settings-trio__card-head"><div><strong>{trio.locked ? 'Locked trio' : 'Trio in progress'}</strong><span>{occupied}/3 spots reserved · {trio.memberCount} accepted</span></div><span className={`settings-trio__status ${trio.locked ? 'is-locked' : 'is-pending'}`}>{trio.locked ? 'Accepted' : 'Pending'}</span></div>
        <div className="settings-trio__slots" aria-label={`${occupied} of 3 trio spots reserved`}>
          {[0, 1, 2].map((index) => {
            const member = trio.members[index];
            const invitation = trio.invitations[index - trio.memberCount];
            const isYou = member === currentUid;
            return <div className={`settings-trio__slot ${member ? 'is-accepted' : invitation ? 'is-invited' : 'is-open'}`} key={`${trio.id}-${index}`}>
              <span className="settings-trio__slot-icon">{member ? <UserRound size={18} aria-hidden="true" /> : invitation ? <Clock3 size={18} aria-hidden="true" /> : <span aria-hidden="true">+</span>}</span>
              <span><strong>{member ? (isYou ? 'You' : 'Accepted teammate') : invitation ? 'Invitation pending' : 'Open player slot'}</strong>{invitation && <small><Clock3 size={12} aria-hidden="true" /> {countdown(invitation.expiresAt, now)}</small>}{member && !isYou && <small>Accepted</small>}{!member && !invitation && <small>Ready to reserve</small>}</span>
            </div>;
          })}
        </div>
        {trio.role === 'invited' && <div className="settings-trio__invite-actions"><p>You’ve been invited to join this trio.</p><div><Button type="button" size="small" disabled={busy} onClick={() => action('accept', trio.id)}>Accept invitation</Button>{' '}<Button type="button" size="small" variant="secondary" disabled={busy} onClick={() => action('decline', trio.id)}>Decline</Button></div></div>}
        {trio.role !== 'invited' && <div className="settings-trio__controls">{trio.role === 'owner' && !trio.locked && openSlots > 0 && <div className="settings-trio__invite-form"><label htmlFor={`trio-user-${trio.id}`}>Invite an eligible teammate</label><div><input id={`trio-user-${trio.id}`} className="ui-field__input" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Player username" autoComplete="off" /><Button type="button" size="small" disabled={busy || !username.trim()} onClick={() => action('invite', trio.id)}>Invite</Button></div><small>They’ll have 48 hours to accept.</small></div>}{trio.role === 'owner' && !trio.locked && openSlots > 0 && <Button type="button" size="small" variant="secondary" leadingIcon={<Link2 />} disabled={busy} onClick={() => action('create-link', trio.id)}>Generate friend link</Button>}{trio.role === 'owner' && !trio.locked && trio.memberCount === 3 && trio.invitationCount === 0 && <Button type="button" size="small" disabled={busy} onClick={() => action('lock', trio.id)}>Lock trio</Button>}{trio.role === 'owner' && !trio.locked && trio.invitationCount > 0 && <Button type="button" size="small" variant="ghost" disabled={busy} onClick={() => action('clear-invitations', trio.id)}>Cancel pending invites</Button>}<Button type="button" size="small" variant="ghost" disabled={busy} onClick={() => action('leave', trio.id)}>Leave trio</Button></div>}
        {inviteUrl && trio.role === 'owner' && <div className="settings-trio__link" role="status"><div><strong>Friend link ready</strong><small>Share it with one non-paying friend. It expires in 48 hours and can be used once.</small></div><Button type="button" size="small" variant="secondary" leadingIcon={copied ? <Check /> : <Copy />} onClick={() => void copyInvite()}>{copied ? 'Copied' : 'Copy link'}</Button></div>}
      </article>;
    })}
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </section>;
}
