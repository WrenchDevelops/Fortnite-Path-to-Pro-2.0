'use client';
import { collection, doc, getDocs, getFirestore, limit, onSnapshot, orderBy, query, startAfter } from 'firebase/firestore';
import { ArrowLeft, ChevronDown, Flag, LoaderCircle, MessageSquare, MessageSquarePlus, Send, ShieldBan, UserRound, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useCheckout } from '../shell/checkout';
import { useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { chatAction } from '../../lib/chat/client';
import type { ChatMessage, ChatPerson, InboxConversation } from '../../lib/chat/types';
import type { useInbox } from '../../lib/chat/use-inbox';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { siteAsset } from '../../lib/site-assets';
import { Button } from '../ui/Button';
import { PremiumBadge } from '../premium/PremiumBadge';
import { ReportPlayerDialog } from './ReportPlayerDialog';
import './inbox.css';

type Data = ReturnType<typeof useInbox>;
type Tab = 'messages' | 'requests' | 'notifications';
function Avatar({ person }: { person: ChatPerson }) { return <span className="inbox-avatar">{person.avatar ? <img src={person.avatar} alt=""/> : <UserRound aria-hidden="true"/>}</span>; }
function details(person: ChatPerson) { return [person.region, person.role].filter(Boolean).join(' · ') || 'Player'; }
function time(value: number) { return value ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(value) : ''; }

export function Inbox({ uid, data, kind, open, switching, onClose, closeRef, initialConversation, selectionVersion }: { uid: string; data: Data; kind: 'chat' | 'notifications'; open: boolean; switching: boolean; onClose: () => void; closeRef: RefObject<HTMLButtonElement | null>; initialConversation: string; selectionVersion: number }) {
  const checkout = useCheckout();
  const [tab, setTab] = useState<Tab>(kind === 'notifications' ? 'notifications' : 'messages');
  const [selected, setSelected] = useState('');
  const [search, setSearch] = useState('');
  function moveTab(event: React.KeyboardEvent<HTMLDivElement>) {
    const tabs: Tab[] = ['messages', 'requests'];
    const index = tabs.indexOf(tab);
    const next = event.key === 'ArrowRight' ? tabs[(index + 1) % tabs.length] : event.key === 'ArrowLeft' ? tabs[(index + tabs.length - 1) % tabs.length] : event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1] : null;
    if (!next) return;
    event.preventDefault(); setTab(next); setSelected('');
    document.getElementById(`inbox-tab-${kind}-${next}`)?.focus();
  }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => { setTab(kind === 'notifications' ? 'notifications' : 'messages'); }, [kind]);
  useEffect(() => { if (initialConversation) { setTab('messages'); setSelected(initialConversation); } }, [initialConversation, selectionVersion]);
  useEffect(() => { if (open && tab === 'notifications' && data.notificationCount) void chatAction('read-notifications').catch(() => setError('Could not mark notifications as read.')); }, [open, tab, data.notificationCount]);
  const conversation = data.conversations.find(item => item.id === selected);
  const filtered = useMemo(() => data.conversations.filter(item => `${item.peer.name} ${item.peer.username}`.toLowerCase().includes(search.trim().toLowerCase())), [data.conversations, search]);
  async function act(action: string, id: string) { setBusy(id); setError(''); try { await chatAction(action, { id }); if (action === 'accept') { setSelected(id); setTab('messages'); } } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update the request.'); } finally { setBusy(''); } }
  const requestCount = data.requestCount;
  const content = kind === 'notifications'
    ? data.notifications.length
      ? <div className="inbox-list">{data.notifications.map(item => <article className="inbox-notification" key={item.id}><p>{item.text}</p><small>{time(item.createdAt)}</small></article>)}</div>
      : <EmptyState image={siteAsset('/assets/containers/drawer-empty.png')} title="You're all caught up" copy="New notifications will show up here."/>
    : tab === 'messages'
      ? conversation
        ? <Conversation key={conversation.id} uid={uid} item={conversation} onBack={() => setSelected('')}/>
        : <div className="inbox-messages-list">{filtered.length ? <div className="inbox-list">{filtered.map(item => <button className="inbox-row" type="button" key={item.id} onClick={() => setSelected(item.id)}><Avatar person={item.peer}/><span className="inbox-row__content"><strong>{item.type === 'trio' ? 'Your trio' : item.peer.name}{item.peer.premium ? <PremiumBadge /> : null}</strong><small>{item.lastMessage || (item.type === 'trio' ? 'Private trio chat' : details(item.peer))}</small></span>{item.unread > 0 && <span className="inbox-count" aria-label={`${item.unread} unread messages`}>{item.unread > 99 ? '99+' : item.unread}</span>}</button>)}</div> : search ? <p className="inbox-empty">No conversations match “{search}”.</p> : <EmptyState image={siteAsset('/assets/containers/drawer-empty.png')} title="You don't have any conversations" copy="Looks like you don't have any active conversations going on. Once a chat is started they'll appear here."/>}</div>
      : data.requests.filter(item => item.status === 'pending').length
        ? <div className="inbox-list">{data.requests.filter(item => item.status === 'pending').map(item => { const incoming = item.recipient.uid === uid, peer = incoming ? item.sender : item.recipient, trioInvite = item.kind === 'trio'; return <article className="inbox-request" key={item.id}><div className="inbox-request__identity"><Avatar person={peer}/><div><strong>{peer.name}</strong><p>{details(peer)}</p><small>{time(item.updatedAt)}</small></div></div><p>{incoming ? (trioInvite ? 'Invited you to find a trio together.' : 'Wants to start a conversation with you.') : (trioInvite ? 'Trio invitation sent.' : 'Chat request sent.')}</p><a className="inbox-profile-link" href={`/@${encodeURIComponent(peer.username.toLowerCase())}`}>View profile</a><div className="inbox-request__actions">{incoming ? <><Dialog.Root><Dialog.Trigger asChild><Button size="small" variant="ghost" disabled={!!busy}>Block</Button></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="inbox-dialog-overlay"/><Dialog.Content className="inbox-dialog"><Dialog.Title>Block {peer.name}?</Dialog.Title><Dialog.Description>This player will no longer be able to send you requests or messages.</Dialog.Description><div className="inbox-dialog__actions"><Dialog.Close asChild><Button variant="secondary">Cancel</Button></Dialog.Close><Button variant="destructive" loading={busy === item.id} onClick={() => void act('block', item.id)}>Block player</Button></div></Dialog.Content></Dialog.Portal></Dialog.Root><Button size="small" variant="secondary" disabled={!!busy} onClick={() => void act('decline', item.id)}>Decline</Button><Button size="small" loading={busy === item.id} onClick={() => void act('accept', item.id)}>{trioInvite ? 'Accept invite' : 'Accept request'}</Button></> : <Button size="small" variant="secondary" loading={busy === item.id} onClick={() => void act('cancel', item.id)}>Cancel request</Button>}</div></article>; })}</div>
        : <EmptyState image={siteAsset('/assets/containers/drawer-empty.png')} title="No chat requests" copy="Incoming and outgoing chat requests will appear here."/>;
  return <div className={`app-cart${switching && open ? ' app-cart--switching' : ''}`} id={`${kind}-panel`} aria-hidden={open ? undefined : true} inert={!open || checkout.active ? true : undefined}><section className={`app-cart__panel inbox inbox--${kind}`} aria-labelledby={`${kind}-title`}><header className="app-cart__header"><h2 className="app-cart__title" id={`${kind}-title`}>{kind === 'notifications' ? 'Notifications' : 'Chat'}</h2><button ref={closeRef} className="app-cart__close" aria-label={`Close ${kind === 'chat' ? 'chat' : 'notifications'}`} onClick={onClose}><X className="icon icon--small" aria-hidden="true"/></button></header>{kind === 'chat' && <div className="inbox-tabs" role="tablist" aria-label="Chat sections" onKeyDown={moveTab}>{([['messages', 'Messages', data.messageCount], ['requests', 'Requests', requestCount]] as const).map(([value,label,count]) => <button key={value} type="button" role="tab" id={`inbox-tab-${kind}-${value}`} aria-controls={`inbox-panel-${kind}`} tabIndex={tab === value ? 0 : -1} aria-selected={tab === value} onClick={() => { setTab(value); setSelected(''); }}>{label}{count > 0 && <span className="inbox-count" aria-label={`${count} unread`}>{count > 99 ? '99+' : count}</span>}</button>)}</div>}<div className="inbox-body" role={kind === 'chat' ? 'tabpanel' : undefined} id={`inbox-panel-${kind}`} aria-labelledby={kind === 'chat' ? `inbox-tab-${kind}-${tab}` : `${kind}-title`}>{(data.error || error) && <p className="inbox-error" role="alert">{error || data.error}</p>}{data.loading ? <p className="inbox-empty"><LoaderCircle className="inbox-spinner" aria-hidden="true"/> Loading {kind === 'chat' ? 'chat' : 'notifications'}…</p> : content}{kind === 'chat' && tab === 'messages' && !conversation && !data.loading && <label className="inbox-find"><MessageSquarePlus aria-hidden="true"/><span className="sr-only">Find someone to chat with</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Find someone to chat with…"/><ChevronDown aria-hidden="true"/></label>}</div></section></div>;
}

function EmptyState({ image, title, copy }: { image: string; title: string; copy: string }) {
  return <div className="drawer-empty inbox-empty-state"><img className="drawer-empty__art" src={image} alt=""/><h3 className="drawer-empty__title">{title}</h3><p className="drawer-empty__copy">{copy}</p></div>;
}

function Conversation({ uid, item, onBack }: { uid: string; item: InboxConversation; onBack: () => void }) {
  const [recent, setRecent] = useState<ChatMessage[]>([]), [older, setOlder] = useState<ChatMessage[]>([]);
  const [peerRead, setPeerRead] = useState(0), [more, setMore] = useState(false), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(''), [error, setError] = useState(''), [reportOpen, setReportOpen] = useState(false), [blockOpen, setBlockOpen] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const lastReceipt = useRef(0);
  const history = useRef<HTMLDivElement>(null);
  const previousRecent = useRef<ChatMessage[]>([]);
  const scrollToLatest = useRef(true);
  useEffect(() => {
    const store = getFirestore(getFirebaseWebApp());
    const fail = () => { setLoading(false); setError('Could not load this conversation.'); };
    const stopMessages = onSnapshot(query(collection(store, 'conversations', item.id, 'messages'), orderBy('sequence', 'desc'), limit(30)), snapshot => {
      const next = snapshot.docs.map(d => ({ ...d.data(), id: d.id }) as ChatMessage);
      const panel = history.current;
      scrollToLatest.current = !previousRecent.current.length || !panel || panel.scrollHeight - panel.scrollTop - panel.clientHeight < 120;
      const nextIds = new Set(next.map(message => message.id));
      const dropped = previousRecent.current.filter(message => !nextIds.has(message.id));
      if (dropped.length) setOlder(previous => [...previous, ...dropped]);
      previousRecent.current = next;
      setRecent(next); setMore(snapshot.size === 30); setLoading(false);
    }, fail);
    const stopConversation = onSnapshot(doc(store, 'conversations', item.id), snapshot => { if (snapshot.exists()) setPeerRead(Number(snapshot.data().lastRead?.[item.peer.uid] || 0)); }, fail);
    return () => { stopMessages(); stopConversation(); };
  }, [item.id, item.peer.uid]);
  useEffect(() => { if (scrollToLatest.current && history.current) history.current.scrollTop = history.current.scrollHeight; }, [recent, loading]);
  useEffect(() => {
    const sequence = recent[0]?.sequence || 0;
    if (item.unread > 0 && sequence > lastReceipt.current) { lastReceipt.current = sequence; void chatAction('read', { id: item.id, sequence, messageId: recent[0].id }).catch(() => { lastReceipt.current = 0; setError('Could not update your read receipt.'); }); }
  }, [item.id, item.unread, recent]);
  const messages = [...new Map([...older, ...recent].map(message => [message.id, message])).values()].sort((a, b) => a.sequence - b.sequence);
  async function send(event: FormEvent) { event.preventDefault(); if (!draft.trim() || busy) return; setBusy(true); setError(''); try { await chatAction('send', { id: item.id, text: draft }); setDraft(''); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not send your message.'); } finally { setBusy(false); } }
  async function loadMore() { const oldest = messages[0]; if (!oldest || busy) return; setBusy(true); try { const store = getFirestore(getFirebaseWebApp()); const snap = await getDocs(query(collection(store, 'conversations', item.id, 'messages'), orderBy('sequence', 'desc'), startAfter(oldest.sequence), limit(30))); setOlder(previous => [...previous, ...snap.docs.map(d => ({ ...d.data(), id: d.id }) as ChatMessage)]); setMore(snap.size === 30); } catch { setError('Could not load older messages.'); } finally { setBusy(false); } }
  async function doBlock() { setBusy(true); try { await chatAction('block', { id: item.id }); setBlockOpen(false); onBack(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not block this player.'); } finally { setBusy(false); } }
  return <div className="conversation"><div className="conversation__header"><button className="inbox-icon" aria-label="Back to conversations" onClick={onBack}><ArrowLeft/></button><Avatar person={item.peer}/>{item.type === 'trio' ? <div><strong>Your trio</strong><small>Private · current members only</small></div> : <><a href={`/@${encodeURIComponent(item.peer.username.toLowerCase())}`}><strong>{item.peer.name}{item.peer.premium ? <PremiumBadge /> : null}</strong><small>{details(item.peer)}</small></a><ReportPlayerDialog name={item.peer.name} conversationId={item.id} open={reportOpen} busy={busy} onOpenChange={setReportOpen} onBusy={setBusy} onSubmitted={() => setError('Report submitted.')} onError={setError} /><Dialog.Root open={blockOpen} onOpenChange={setBlockOpen}><Dialog.Trigger asChild><button className="inbox-icon" aria-label="Block player"><ShieldBan/></button></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="inbox-dialog-overlay"/><Dialog.Content className="inbox-dialog"><Dialog.Title>Block {item.peer.name}?</Dialog.Title><Dialog.Description>Both players will lose access to this conversation and cannot send each other requests.</Dialog.Description><div className="inbox-dialog__actions"><Dialog.Close asChild><Button variant="secondary">Cancel</Button></Dialog.Close><Button variant="destructive" loading={busy} onClick={() => void doBlock()}>Block player</Button></div></Dialog.Content></Dialog.Portal></Dialog.Root></>}</div>{item.type === 'trio' && <ReportPlayerDialog name="trio message" conversationId={item.id} messageId={reportMessage || undefined} hideTrigger open={reportOpen} busy={busy} onOpenChange={setReportOpen} onBusy={setBusy} onSubmitted={() => setError('Report submitted.')} onError={setError} />}{error && <p className="inbox-error" role="status">{error}</p>}<div ref={history} className="conversation__history" aria-label="Conversation history">{loading ? <p className="inbox-empty">Loading messages…</p> : <>{more && <Button size="small" variant="ghost" loading={busy} onClick={() => void loadMore()}>Load older messages</Button>}{messages.length ? messages.map(message => <article className={`conversation__message${message.senderId === uid ? ' is-mine' : ''}`} key={message.id}><p>{message.text}</p><small>{time(message.createdAt)}{message.senderId === uid && peerRead >= message.sequence ? ' · Read' : ''}</small>{item.type === 'trio' && message.senderId !== uid && <button type="button" className="inbox-icon" aria-label="Report message" onClick={() => { setReportMessage(message.id); setReportOpen(true); }}><Flag aria-hidden="true"/></button>}</article>) : <p className="inbox-empty"><MessageSquare aria-hidden="true"/> Say hello to start the conversation.</p>}</>}</div><form className="conversation__composer" onSubmit={send}><label className="sr-only" htmlFor="chat-message">Write a message</label><textarea id="chat-message" rows={2} value={draft} maxLength={2000} placeholder="Write a message…" onChange={event => setDraft(event.target.value)}/><Button type="submit" variant="icon-only" aria-label="Send message" disabled={!draft.trim()} loading={busy} leadingIcon={<Send/>}/></form></div>;
}
