'use client';
import { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { useAccountSession } from '../../lib/account/use-account';
import { chatAction, chatStatus } from '../../lib/chat/client';
import { Button } from '../ui/Button';
import { doc, getFirestore, onSnapshot } from 'firebase/firestore';
import { getFirebaseWebApp } from '../../lib/firebase-client';

export function RequestChat({ username }: { username: string }) {
  const { user, ready } = useAccountSession();
  const [status, setStatus] = useState('loading');
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  async function refresh() {
    const result = await chatStatus(username);
    setStatus(result.status || 'none'); setId(result.conversationId || result.requestId || ''); setBlockedByMe(!!result.blockedByMe);
  }
  useEffect(() => {
    let active = true;
    setStatus('loading'); setError('');
    if (!ready) return;
    if (!user) { setStatus('signed-out'); return; }
    void chatStatus(username).then(result => { if (active) { setStatus(result.status || 'none'); setId(result.conversationId || result.requestId || ''); setBlockedByMe(!!result.blockedByMe); } }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [username, user, ready]);
  useEffect(() => {
    if (!user || !id || !['outgoing', 'incoming', 'connected'].includes(status)) return;
    try { return onSnapshot(doc(getFirestore(getFirebaseWebApp()), 'communicationInboxes', user.uid, 'requests', id), snapshot => {
      const value = snapshot.data();
      if (!value) { void refresh().catch(() => undefined); return; }
      if (value.status === 'accepted') setStatus('connected');
      else if (value.status === 'pending') setStatus(value.sender?.uid === user.uid ? 'outgoing' : 'incoming');
      else setStatus('none');
    }, () => undefined); } catch { return; }
  }, [user, id, username, status]);
  if (!ready || status === 'loading' || status === 'self') return null;
  if (status === 'signed-out') return <Button href="/login" variant="secondary" leadingIcon={<MessageSquare/>}>Sign in to chat</Button>;
  if (status === 'blocked' && !blockedByMe) return <span className="chat-request-note">Chat unavailable</span>;
  async function act(action: string) {
    setBusy(true); setError('');
    try { const result = await chatAction(action, action === 'request' || action === 'unblock' ? { username } : { id }); await refresh(); if (action === 'accept' && result && typeof result === 'object' && 'id' in result) window.dispatchEvent(new CustomEvent('open-inbox', { detail: { tab: 'messages', id: String(result.id) } })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update your request.'); }
    finally { setBusy(false); }
  }
  return <div className="chat-profile-actions">{status === 'blocked' ? <Button variant="secondary" loading={busy} onClick={() => void act('unblock')}>Unblock player</Button> : status === 'connected' ? <Button variant="secondary" leadingIcon={<MessageSquare/>} onClick={() => window.dispatchEvent(new CustomEvent('open-inbox', { detail: { tab: 'messages', id } }))}>Open conversation</Button> : status === 'incoming' ? <><Button loading={busy} onClick={() => void act('accept')}>Accept request</Button><Button variant="secondary" disabled={busy} onClick={() => void act('decline')}>Decline</Button></> : status === 'outgoing' ? <><span className="chat-request-note">Request pending</span><Button variant="secondary" loading={busy} onClick={() => void act('cancel')}>Cancel request</Button></> : status === 'error' ? <Button variant="secondary" onClick={() => { setStatus('loading'); void refresh().catch(() => setStatus('error')); }}>Try chat again</Button> : <Button variant="secondary" loading={busy} leadingIcon={<MessageSquare/>} onClick={() => void act('request')}>Request to chat</Button>}{error && <span className="chat-request-error" role="alert">{error}</span>}</div>;
}
