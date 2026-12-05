import 'server-only';

import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';

export type EmailKind = 'purchase' | 'coaching' | 'masterclass' | 'premium' | 'renewal' | 'payment-failed' | 'cancellation' | 'account-created' | 'trio-invitation' | 'trio-accepted' | 'announcement' | 'deployment';
export type EmailContent = { title: string; intro: string; details?: Record<string, string>; action?: { label: string; url: string }; kind?: EmailKind };
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function renderEmail(content: EmailContent, preferencesUrl?: string) {
  const details = Object.entries(content.details || {}).map(([key, value]) => `<tr><td style="padding:10px 0;color:#C0C0D1;border-bottom:1px solid #282834">${escape(key)}</td><td style="padding:10px 0;text-align:right;color:#fff;border-bottom:1px solid #282834">${escape(value)}</td></tr>`).join('');
  const button = content.action ? `<p style="margin:28px 0"><a href="${escape(content.action.url)}" style="display:inline-block;background:#FCD23E;color:#0E0E11;padding:13px 20px;border-radius:8px;text-decoration:none;font-weight:700">${escape(content.action.label)}</a></p>` : '';
  const footer = preferencesUrl ? `<p style="margin-top:28px;color:#9494A8;font-size:12px">You received this update from Path to Pro. <a href="${escape(preferencesUrl)}" style="color:#FCD23E">Email preferences</a></p>` : '';
  const brand = process.env.EMAIL_LOGO_URL
    ? `<img src="${escape(process.env.EMAIL_LOGO_URL)}" width="142" alt="Path to Pro" style="display:block;max-width:100%;height:auto">`
    : '<span style="font-family:Arial,sans-serif;font-size:18px;font-weight:700;color:#fff">PATH TO <span style="color:#FCD23E">PRO</span></span>';
  const html = `<!doctype html><html><body style="margin:0;background:#07070A;color:#fff;font-family:Inter,Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#07070A;padding:28px 12px"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#0E0E11;border:1px solid #282834;border-radius:12px"><tr><td style="padding:24px 28px;border-bottom:1px solid #282834">${brand}</td></tr><tr><td style="padding:28px"><h1 style="margin:0 0 14px;font-family:Sora,Arial,sans-serif;font-size:25px;line-height:1.3">${escape(content.title)}</h1><p style="margin:0;color:#C0C0D1;font-size:16px;line-height:1.6">${escape(content.intro)}</p>${details ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;font-size:14px">${details}</table>` : ''}${button}${footer}</td></tr></table></td></tr></table></body></html>`;
  const text = [content.title, content.intro, ...Object.entries(content.details || {}).map(([k, v]) => `${k}: ${v}`), content.action ? `${content.action.label}: ${content.action.url}` : '', preferencesUrl ? `Email preferences: ${preferencesUrl}` : ''].filter(Boolean).join('\n\n');
  return { html, text };
}

export function preferenceToken(uid: string, email: string) {
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.RESEND_API_KEY || '';
  if (!secret) throw new Error('Email unsubscribe signing is not configured.');
  return createHmac('sha256', secret).update(`${uid}:${email.toLowerCase()}`).digest('hex');
}

export function verifyPreferenceToken(uid: string, email: string, token: string) {
  const expected = Buffer.from(preferenceToken(uid, email));
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function sendEmail(input: { id: string; to: string; subject: string; content: EmailContent; uid?: string; marketing?: boolean }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.to)) throw new Error('Invalid email recipient.');
  const db = getFirestore(getFirebaseAdminApp());
  const docId = `${input.id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120)}_${createHash('sha256').update(input.id).digest('hex').slice(0, 24)}`;
  const ref = db.collection('emailDeliveries').doc(docId);
  const claim = await db.runTransaction(async tx => {
    const current = await tx.get(ref);
    if (['delivered', 'suppressed', 'dry_run'].includes(String(current.get('status') || ''))) return null;
    const updated = Number(current.get('updatedAt') || 0);
    if (current.get('status') === 'sending' && Date.now() - updated < 120_000) return null;
    const attempts = Number(current.get('attempts') || 0) + 1;
    tx.set(ref, { status: 'sending', recipient: input.to, subject: input.subject, kind: input.content.kind || 'transactional', attempts, updatedAt: Date.now(), retryPayload: { id: input.id, to: input.to, subject: input.subject, content: input.content, uid: input.uid || null, marketing: input.marketing === true } }, { merge: true });
    return { attempts };
  });
  if (!claim) return;
  if (input.marketing && input.uid) {
    const pref = (await db.collection('emailPreferences').doc(input.uid).get()).data();
    const category = input.content.kind === 'announcement' ? 'productAnnouncements' : input.content.kind === 'masterclass' ? 'masterclassLessons' : input.content.kind === 'trio-invitation' ? 'trioInvitations' : input.content.kind === 'trio-accepted' ? 'trioActivity' : 'marketing';
    if (pref?.email === false || pref?.[category] === false) { await ref.set({ status: 'suppressed', retryPayload: FieldValue.delete(), updatedAt: Date.now() }, { merge: true }); return; }
  }
  const key = process.env.RESEND_API_KEY || '';
  const enabled = process.env.RESEND_EMAILS_ENABLED === 'true';
  const from = process.env.RESEND_FROM_EMAIL || '';
  const adminTest = process.env.RESEND_TEST_MODE === 'true';
  const email = input.to;
  const prefsUrl = input.uid && process.env.NEXT_PUBLIC_SITE_URL
    ? `${process.env.NEXT_PUBLIC_SITE_URL}/api/email/unsubscribe?uid=${encodeURIComponent(input.uid)}&email=${encodeURIComponent(email)}&token=${preferenceToken(input.uid, email)}` : undefined;
  const { html, text } = renderEmail(input.content, input.marketing ? prefsUrl : undefined);
  const unsubscribeHeader = prefsUrl ? { 'List-Unsubscribe': `<${prefsUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {};
  const payload = { from: from || 'Path to Pro <notifications@fortnitepathtopro.com>', to: adminTest ? [process.env.EMAIL_TEST_RECIPIENT || 'test@example.invalid'] : [email], subject: input.subject, html, text, ...(Object.keys(unsubscribeHeader).length ? { headers: unsubscribeHeader } : {}) };
  if (!enabled || !key || !from || adminTest) {
    await ref.set({ status: 'dry_run', simulated: true, retryPayload: FieldValue.delete(), updatedAt: Date.now() }, { merge: true });
    console.info('Email dry run', input.id, input.content.kind || 'transactional');
    return;
  }
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': input.id }, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000) });
  } catch (error) {
    await ref.set({ status: 'retry', lastError: error instanceof Error ? error.message.slice(0, 250) : 'Network delivery failed', retryAt: Date.now() + Math.min(3600_000, 30_000 * 2 ** Math.min(claim.attempts - 1, 7)), updatedAt: Date.now() }, { merge: true });
    throw error;
  }
  const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
  if (!response.ok) {
    await ref.set({ status: 'retry', lastError: result.message || `Resend HTTP ${response.status}`, retryAt: Date.now() + Math.min(3600_000, 30_000 * 2 ** Math.min(claim.attempts - 1, 7)), updatedAt: Date.now() }, { merge: true });
    throw new Error(`Resend delivery failed (${response.status}).`);
  }
  await ref.set({ status: 'delivered', resendId: result.id || null, deliveredAt: Date.now(), retryPayload: FieldValue.delete(), retryAt: FieldValue.delete(), updatedAt: Date.now() }, { merge: true });
}

export function emailFrom(value: unknown): string | null {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value.trim().toLowerCase() : null;
}

export async function syncResendContact(email: string, firstName: string, preferences: Record<string, unknown>, emailChanged = false) {
  if (process.env.RESEND_CONTACT_SYNC_ENABLED !== 'true') return;
  const key = process.env.RESEND_API_KEY || '';
  if (!key) throw new Error('Resend contact sync has no API key.');
  const configured = [
    { id: process.env.RESEND_MASTERCLASS_SEGMENT_ID || '', enabled: preferences.email !== false && preferences.masterclassLessons === true },
    { id: process.env.RESEND_ANNOUNCEMENTS_SEGMENT_ID || '', enabled: preferences.email !== false && preferences.productAnnouncements === true },
  ].filter((segment): segment is { id: string; enabled: boolean } => Boolean(segment.id));
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const get = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(email)}`, { headers, signal: AbortSignal.timeout(8000) });
  let contactId = '';
  if (get.status === 404 && !configured.some(segment => segment.enabled)) return;
  if (get.ok) {
    const body = await get.json() as { id?: string };
    contactId = body.id || '';
    if (contactId && emailChanged) {
      const patch = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(contactId)}`, { method: 'PATCH', headers, body: JSON.stringify(emailChanged ? { unsubscribed: preferences.email === false } : {}), signal: AbortSignal.timeout(8000) });
      if (!patch.ok) throw new Error(`Resend contact update failed (${patch.status}).`);
    }
  } else if (get.status === 404) {
    const create = await fetch('https://api.resend.com/contacts', { method: 'POST', headers, body: JSON.stringify({ email, firstName, unsubscribed: preferences.email === false, segments: configured.filter(segment => segment.enabled).map(segment => ({ id: segment.id })) }), signal: AbortSignal.timeout(8000) });
    const body = await create.json().catch(() => ({})) as { id?: string; message?: string };
    if (!create.ok || !body.id) throw new Error(body.message || `Resend contact create failed (${create.status}).`);
    contactId = body.id;
  } else throw new Error(`Resend contact lookup failed (${get.status}).`);
  if (!contactId) throw new Error('Resend did not return a contact ID.');
  const currentResponse = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(contactId)}/segments`, { headers, signal: AbortSignal.timeout(8000) });
  if (!currentResponse.ok) throw new Error(`Resend contact segments lookup failed (${currentResponse.status}).`);
  const currentBody = await currentResponse.json() as { data?: Array<{ id?: string }> };
  const current = new Set((currentBody.data || []).map(item => item.id).filter((id): id is string => typeof id === 'string'));
  await Promise.all(configured.map(async segment => {
    const has = current.has(segment.id);
    if (segment.enabled && !has) {
      const response = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(contactId)}/segments/${encodeURIComponent(segment.id)}`, { method: 'POST', headers, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Could not add Resend contact to segment (${response.status}).`);
    } else if (!segment.enabled && has) {
      const response = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(contactId)}/segments/${encodeURIComponent(segment.id)}`, { method: 'DELETE', headers, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Could not remove Resend contact from segment (${response.status}).`);
    }
  }));
}
