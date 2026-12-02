'use client';
import { collection, getFirestore, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { getFirebaseWebApp } from '../firebase-client';
import type { InboxConversation, InboxNotification, InboxRequest } from './types';

export function useInbox(uid?: string) {
  const [requests, setRequests] = useState<InboxRequest[]>([]);
  const [conversations, setConversations] = useState<InboxConversation[]>([]);
  const [notifications, setNotifications] = useState<InboxNotification[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setRequests([]); setConversations([]); setNotifications([]); setError(''); setLoading(!!uid);
    if (!uid) return;
    let active = true;
    const loaded = new Set<string>();
    const ready = (section: string) => { loaded.add(section); if (active && loaded.size >= 3) setLoading(false); };
    const fail = () => { if (active) { setLoading(false); setError('Could not load your inbox. Please try again.'); } };
    try {
      const store = getFirestore(getFirebaseWebApp());
      const listen = (section: string, field: string, update: (items: never[]) => void) => onSnapshot(query(collection(store, 'communicationInboxes', uid, section), orderBy(field, 'desc')), snap => { if (!active) return; update(snap.docs.map(doc => ({ ...doc.data(), id: doc.id })) as never[]); ready(section); }, fail);
      const unsub = [listen('requests', 'updatedAt', setRequests), listen('conversations', 'updatedAt', setConversations), listen('notifications', 'createdAt', setNotifications)];
      return () => { active = false; unsub.forEach(stop => stop()); };
    } catch { fail(); }
  }, [uid]);
  return { requests, conversations, notifications, error, loading, requestCount: requests.filter(item => item.status === 'pending' && item.recipient.uid === uid).length, messageCount: conversations.reduce((total, item) => total + (item.unread || 0), 0), notificationCount: notifications.filter(item => !item.read).length };
}
