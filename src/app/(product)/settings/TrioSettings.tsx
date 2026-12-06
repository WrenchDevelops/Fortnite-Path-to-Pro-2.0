'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Clock3, Copy, Link2, UserRound, UsersRound } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { currentUser } from '../../../lib/account/client';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../../lib/firebase-client';

type Invitation = { uid: string; createdAt: number; expiresAt: number };
type Trio = { id: string; role: 'owner' | 'member' | 'invited'; locked: boolean; memberCount: number; invitationCount: number; members: string[]; invitations: Invitation[] };
type DestructiveAction = { name: 'leave' | 'split' | 'disband'; trio: Trio };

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
  const [confirmation, setConfirmation] = useState<DestructiveAction | null>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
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
  useEffect(() => {
    const dialog = confirmationDialog.current;
    if (!dialog) return;
    if (confirmation && !dialog.open) dialog.showModal();
    else if (!confirmation && dialog.open) dialog.close();
  }, [confirmation]);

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
      setMessage(actionName === 'leave' || actionName === 'split' ? 'You left the trio. Shared access has ended.' : actionName === 'disband' ? 'The captain disbanded the trio. Shared access has ended.' : 'Trio updated.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update your trio.'); }
    finally { setBusy(false); }
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function confirmDestructiveAction() {
    if (!confirmation) return;
    const actionName = confirmation.name;
    const trioId = confirmation.trio.id;
    setConfirmation(null);
    void action(actionName, trioId);
  }

  const currentUid = useMemo(() => currentUser()?.uid || '', [trios]);
  return <section className="settings-surface settings-trio" aria-labelledby="trio-settings-title">
    <div className="settings-trio__heading"><div><h3 id="trio-settings-title">Pending trio roster</h3><p>Reserve a spot for up to two eligible teammates. Invitations expire after 48 hours and release their slot automatically.</p></div><UsersRound size={22} aria-hidden="true" /></div>
    {!trios.length && <div className="settings-trio__empty"><div><strong>No trio yet</strong><p>Find players to team up with, then invite them to your roster.</p></div><Button href="/players" variant="secondary" trailingIcon={<ArrowRight size={16} />}>Find players</Button></div>}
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
        {trio.role !== 'invited' && <div className="settings-trio__controls">{trio.role === 'owner' && !trio.locked && openSlots > 0 && <div className="settings-trio__invite-form"><label htmlFor={`trio-user-${trio.id}`}>Invite an eligible teammate</label><div><input id={`trio-user-${trio.id}`} className="ui-field__input" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Player username" autoComplete="off" /><Button type="button" size="small" disabled={busy || !username.trim()} onClick={() => action('invite', trio.id)}>Invite</Button></div><small>They’ll have 48 hours to accept.</small></div>}{trio.role === 'owner' && !trio.locked && openSlots > 0 && <Button type="button" size="small" variant="secondary" leadingIcon={<Link2 />} disabled={busy} onClick={() => action('create-link', trio.id)}>Generate friend link</Button>}{trio.role === 'owner' && !trio.locked && trio.memberCount === 3 && trio.invitationCount === 0 && <Button type="button" size="small" disabled={busy} onClick={() => action('lock', trio.id)}>Lock trio</Button>}{trio.role === 'owner' && !trio.locked && trio.invitationCount > 0 && <Button type="button" size="small" variant="ghost" disabled={busy} onClick={() => action('clear-invitations', trio.id)}>Cancel pending invites</Button>}{trio.locked ? trio.role === 'owner' ? <Button type="button" size="small" variant="destructive" disabled={busy} onClick={() => setConfirmation({ name: 'disband', trio })}>Disband trio</Button> : <Button type="button" size="small" variant="ghost" disabled={busy} onClick={() => setConfirmation({ name: 'split', trio })}>Split with Trio</Button> : <Button type="button" size="small" variant="ghost" disabled={busy} onClick={() => setConfirmation({ name: 'leave', trio })}>Leave trio</Button>}</div>}
        {inviteUrl && trio.role === 'owner' && <div className="settings-trio__link" role="status"><div><strong>Friend link ready</strong><small>Share it with one non-paying friend. It expires in 48 hours and can be used once.</small></div><Button type="button" size="small" variant="secondary" leadingIcon={copied ? <Check /> : <Copy />} onClick={() => void copyInvite()}>{copied ? 'Copied' : 'Copy link'}</Button></div>}
      </article>;
    })}
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    <dialog className="settings-trio__dialog" ref={confirmationDialog} aria-labelledby="trio-confirm-title" aria-describedby="trio-confirm-copy" onCancel={() => setConfirmation(null)}>
      <h3 id="trio-confirm-title">{confirmation?.name === 'disband' ? 'Disband this trio?' : confirmation?.name === 'split' ? 'Split with Trio?' : 'Leave this trio?'}</h3>
      <p id="trio-confirm-copy">{confirmation?.name === 'disband' ? 'This ends the team for everyone and removes shared Masterclass access and private team chat. Each player keeps their own purchases and course progress.' : confirmation?.name === 'split' ? 'You will leave the locked team. Shared Masterclass access and private team chat will end for the roster until it is locked again. Your purchases and course progress stay with you.' : 'You will leave this roster and its invitations will be cleared. Individual purchases and course progress are not affected.'}</p>
      <div className="settings-trio__dialog-actions"><Button type="button" variant="secondary" onClick={() => setConfirmation(null)}>Cancel</Button><Button type="button" variant="destructive" disabled={busy} onClick={confirmDestructiveAction}>{confirmation?.name === 'disband' ? 'Disband trio' : confirmation?.name === 'split' ? 'Split with Trio' : 'Leave trio'}</Button></div>
    </dialog>
  </section>;
}
