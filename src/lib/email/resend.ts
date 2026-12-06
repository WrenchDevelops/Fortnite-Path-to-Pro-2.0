import 'server-only';

import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';

export type EmailKind = 'purchase' | 'coaching' | 'masterclass' | 'premium' | 'renewal' | 'payment-failed' | 'cancellation' | 'account-created' | 'trio-invitation' | 'trio-accepted' | 'announcement' | 'deployment';
export type EmailContent = {
  title: string; intro: string; details?: Record<string, string>; action?: { label: string; url: string }; kind?: EmailKind;
  recipientName?: string; recipientAvatar?: string; image?: string; imageAlt?: string;
  videoUrl?: string; videoImage?: string; videoImageAlt?: string; accent?: string;
  sections?: Array<{ title: string; body: string; image?: string; imageAlt?: string; url?: string }>;
  roster?: Array<{ name: string; username?: string; avatar?: string; status?: string }>;
};
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const safeImage = (url?: string) => url && /^https:\/\//i.test(url) ? escape(url) : '';
const avatar = (url: string | undefined, name: string) => { const src = safeImage(url); return src ? `<img src="${src}" width="48" height="48" alt="${escape(name)}" style="display:block;width:48px;height:48px;border-radius:50%;object-fit:cover;background:#282834">` : `<span style="display:inline-block;width:48px;height:48px;border-radius:50%;background:#282834;color:#FCD23E;text-align:center;font:bold 20px/48px Arial">${escape(name.trim().slice(0, 1).toUpperCase() || 'P')}</span>`; };

const emailLabels: Record<EmailKind, string> = {
  purchase: 'Order update',
  coaching: 'Coaching',
  masterclass: 'Learning access',
  premium: 'Membership',
  renewal: 'Membership',
  'payment-failed': 'Billing update',
  cancellation: 'Membership',
  'account-created': 'Your account',
  'trio-invitation': 'Trio Finder',
  'trio-accepted': 'Trio Finder',
  announcement: 'Path to Pro news',
  deployment: 'Site update',
};

export function renderEmail(content: EmailContent, preferencesUrl?: string) {
  const kind = content.kind || 'account-created';
  const label = emailLabels[kind];
  const preheader = escape(content.intro.slice(0, 140));
  const details = Object.entries(content.details || {}).map(([key, value]) => `<tr><td style="padding:13px 0;color:#9494A8;border-bottom:1px solid #282834;font:13px/1.45 Arial,sans-serif">${escape(key)}</td><td style="padding:13px 0;text-align:right;color:#fff;border-bottom:1px solid #282834;font:600 13px/1.45 Arial,sans-serif">${escape(value)}</td></tr>`).join('');
  const detailBlock = details ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:24px;padding:4px 18px;background:#14141A;border:1px solid #282834;border-radius:8px">${details}</table>` : '';
  const button = content.action ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:28px"><tr><td bgcolor="#FCD23E" style="border-radius:6px"><a href="${escape(content.action.url)}" style="display:inline-block;padding:13px 19px;color:#0E0E11;text-decoration:none;font:600 14px/20px Arial,sans-serif">${escape(content.action.label)} &nbsp;→</a></td></tr></table>` : '';
  const footer = preferencesUrl ? `<tr><td style="padding:20px 32px 24px;border-top:1px solid #282834;color:#9494A8;font:12px/1.6 Arial,sans-serif">You received this account update from Path to Pro.<br><a href="${escape(preferencesUrl)}" style="color:#C0C0D1;text-decoration:underline">Manage email preferences</a></td></tr>` : `<tr><td style="padding:18px 32px;border-top:1px solid #282834;color:#777787;font:12px/1.6 Arial,sans-serif">Path to Pro · Built for the next level.</td></tr>`;
  const brand = process.env.EMAIL_LOGO_URL
    ? `<img src="${escape(process.env.EMAIL_LOGO_URL)}" width="136" alt="Path to Pro" style="display:block;max-width:100%;height:auto">`
    : '<span style="font:700 16px/1 Arial,sans-serif;letter-spacing:.02em;color:#fff">PATH TO <span style="color:#FCD23E">PRO</span></span>';
  const accent = /^#[0-9a-f]{6}$/i.test(content.accent || '') ? content.accent! : kind === 'premium' ? '#FCD23E' : kind === 'payment-failed' ? '#E7A84B' : '#FCD23E';
  const heroSrc = safeImage(content.image);
  const hero = heroSrc ? `<tr><td style="padding:0"><img src="${heroSrc}" width="600" alt="${escape(content.imageAlt || '')}" style="display:block;width:100%;max-width:600px;height:auto;border:0;background:#14141A"></td></tr>` : '';
  const member = `<tr><td style="padding:24px 32px 0"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td valign="middle">${avatar(content.recipientAvatar, content.recipientName || 'Player')}</td><td style="padding-left:13px;color:#fff;font:bold 14px/1.4 Arial,sans-serif">${escape(content.recipientName || 'Your Path to Pro account')}<br><span style="font:12px/1.4 Arial,sans-serif;color:#9494A8">${kind === 'premium' ? 'PREMIUM MEMBER' : 'PLAYER ACCOUNT'}</span></td></tr></table></td></tr>`;
  const videoSrc = safeImage(content.videoImage || content.image);
  const video = content.videoUrl && /^https:\/\//i.test(content.videoUrl) && videoSrc ? `<tr><td style="padding:22px 32px 0"><a href="${escape(content.videoUrl)}" style="display:block;color:#fff;text-decoration:none"><img src="${videoSrc}" width="536" alt="${escape(content.videoImageAlt || content.imageAlt || 'Watch the preview')}" style="display:block;width:100%;height:auto;border:0"></a><table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:10px auto 0"><tr><td bgcolor="#FCD23E" style="border-radius:6px"><a href="${escape(content.videoUrl)}" style="display:inline-block;padding:10px 16px;color:#0E0E11;text-decoration:none;font:bold 13px Arial,sans-serif">▶ &nbsp; Watch preview</a></td></tr></table></td></tr>` : '';
  const sections = (content.sections || []).map(section => `<tr><td style="padding:22px 32px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${safeImage(section.image) ? `<td width="132" valign="top" style="padding-right:16px"><img src="${safeImage(section.image)}" width="116" alt="${escape(section.imageAlt || '')}" style="display:block;width:116px;height:auto;border:0"></td>` : ''}<td valign="top"><h2 style="margin:0;color:#fff;font:bold 16px/1.4 Arial,sans-serif">${escape(section.title)}</h2><p style="margin:7px 0 0;color:#C0C0D1;font:14px/1.6 Arial,sans-serif">${escape(section.body)}</p>${section.url && /^https:\/\//i.test(section.url) ? `<a href="${escape(section.url)}" style="display:inline-block;margin-top:10px;color:#FCD23E;font:bold 13px Arial,sans-serif">Explore →</a>` : ''}</td></tr></table></td></tr>`).join('');
  const roster = (content.roster || []).length ? `<tr><td style="padding:24px 32px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${content.roster!.slice(0, 3).map(player => `<td width="33%" align="center" valign="top" style="padding:14px 5px;background:#14141A;border:1px solid #282834">${avatar(player.avatar, player.name)}<div style="margin-top:8px;color:#fff;font:bold 12px/1.4 Arial">${escape(player.name)}</div>${player.username ? `<div style="color:#9494A8;font:11px/1.4 Arial">@${escape(player.username)}</div>` : ''}<div style="margin-top:5px;color:${player.status === 'Open slot' ? '#9494A8' : '#FCD23E'};font:10px/1.3 Arial">${escape(player.status || 'TRIO MEMBER')}</div></td>`).join('')}</tr></table></td></tr>` : '';
  const body = `<tr><td class="email-card-pad" style="padding:30px 32px 8px"><h1 class="email-heading" style="margin:0;color:#fff;font:600 27px/1.2 Arial,Helvetica,sans-serif;letter-spacing:-.02em">${escape(content.title)}</h1><p style="margin:16px 0 0;color:#C0C0D1;font:15px/1.7 Arial,Helvetica,sans-serif">${escape(content.intro)}</p>${kind === 'purchase' || kind === 'coaching' || kind === 'renewal' || kind === 'payment-failed' || kind === 'cancellation' || kind === 'trio-invitation' || kind === 'trio-accepted' ? detailBlock : ''}${button}</td></tr>`;
  const signature = kind === 'account-created' || kind === 'premium' ? member : '';
  const composition = kind === 'account-created' ? `${hero}${body}<tr><td style="padding:22px 32px 4px"><span style="color:#FCD23E;font:bold 12px Arial;letter-spacing:.12em">YOUR NEXT MOVE</span></td></tr>${sections || `<tr><td style="padding:16px 32px 0;color:#C0C0D1;font:14px/1.7 Arial">Masterclasses&nbsp;&nbsp; · &nbsp;&nbsp;Trio Finder&nbsp;&nbsp; · &nbsp;&nbsp;Coaching</td></tr>`}${signature}`
    : kind === 'purchase' ? `${hero}${body}${sections}`
    : kind === 'masterclass' ? `${hero}${body}${video}${sections}`
    : kind === 'coaching' ? `${hero}${body}${sections}`
    : kind === 'premium' ? `${signature}${hero}${body}${sections}`
    : kind === 'renewal' ? `${hero}${body}${sections}`
    : kind === 'payment-failed' ? `${body}${hero}<tr><td style="padding:16px 32px 0;color:#E7A84B;font:bold 12px/1.5 Arial;letter-spacing:.06em">PAYMENT ACTION REQUIRED</td></tr>`
    : kind === 'cancellation' ? `${hero}${body}${sections}`
    : kind === 'trio-invitation' ? `${hero}${body}${sections}`
    : kind === 'trio-accepted' ? `${body}${roster}${sections}`
    : kind === 'announcement' ? `${hero}${body}${video}${sections}`
    : `${hero}<tr><td style="padding:16px 32px 0;color:#9494A8;font:bold 11px Arial;letter-spacing:.12em">WHAT'S NEW</td></tr>${body}${sections}${video}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(content.title)}</title><style>@media only screen and (max-width:480px){.email-outer-pad{padding:14px 0!important}.email-card-pad{padding-left:22px!important;padding-right:22px!important}.email-heading{font-size:24px!important}.email-footer{padding-left:22px!important;padding-right:22px!important}}</style></head><body style="margin:0;padding:0;background:#07070A;color:#fff;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#07070A"><tr><td class="email-outer-pad" align="center" style="padding:36px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#0E0E11;border:1px solid #282834;border-top:2px solid ${accent};border-radius:10px;overflow:hidden"><tr><td class="email-card-pad" style="padding:24px 32px;border-bottom:1px solid #282834"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td>${brand}</td><td align="right" style="color:#9494A8;font:11px/1.4 Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase">${escape(label)}</td></tr></table></td></tr>${composition}${footer}</table><p style="margin:16px 0 0;color:#777787;font:11px/1.5 Arial,sans-serif">A message from Fortnite Path To Pro</p></td></tr></table></body></html>`;
  const text = [content.title, content.intro, ...Object.entries(content.details || {}).map(([k, v]) => `${k}: ${v}`), ...(content.sections || []).flatMap(s => [s.title, s.body, s.url || '']), ...(content.roster || []).map(p => `${p.name}${p.username ? ` (@${p.username})` : ''}: ${p.status || 'Trio member'}`), content.videoUrl ? `Watch preview: ${content.videoUrl}` : '', content.action ? `${content.action.label}: ${content.action.url}` : '', preferencesUrl ? `Email preferences: ${preferencesUrl}` : ''].filter(Boolean).join('\n\n');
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

export async function sendEmail(input: { id: string; to: string; subject: string; content: EmailContent; uid?: string; marketing?: boolean; previewTest?: boolean }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.to)) throw new Error('Invalid email recipient.');
  const adminTest = process.env.RESEND_TEST_MODE === 'true';
  const testRecipient = process.env.EMAIL_TEST_RECIPIENT || '';
  if (input.previewTest && (!adminTest || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testRecipient))) throw new Error('Email previews require RESEND_TEST_MODE and a valid EMAIL_TEST_RECIPIENT.');
  const db = getFirestore(getFirebaseAdminApp());
  const docId = `${input.id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120)}_${createHash('sha256').update(input.id).digest('hex').slice(0, 24)}`;
  const serializableContent = JSON.parse(JSON.stringify(input.content)) as EmailContent;
  const ref = db.collection('emailDeliveries').doc(docId);
  const claim = await db.runTransaction(async tx => {
    const current = await tx.get(ref);
    if (['delivered', 'suppressed', 'dry_run'].includes(String(current.get('status') || ''))) return null;
    const updated = Number(current.get('updatedAt') || 0);
    if (current.get('status') === 'sending' && Date.now() - updated < 120_000) return null;
    const attempts = Number(current.get('attempts') || 0) + 1;
    tx.set(ref, { status: 'sending', recipient: input.previewTest ? testRecipient : input.to, subject: input.subject, kind: serializableContent.kind || 'transactional', attempts, updatedAt: Date.now(), retryPayload: { id: input.id, to: input.to, subject: input.subject, content: serializableContent, uid: input.uid || null, marketing: input.marketing === true, previewTest: input.previewTest === true } }, { merge: true });
    return { attempts };
  });
  if (!claim) return;
  if (input.marketing && input.uid) {
    const pref = (await db.collection('emailPreferences').doc(input.uid).get()).data();
    const category = serializableContent.kind === 'announcement' ? 'productAnnouncements' : serializableContent.kind === 'masterclass' ? 'masterclassLessons' : serializableContent.kind === 'trio-invitation' ? 'trioInvitations' : serializableContent.kind === 'trio-accepted' ? 'trioActivity' : 'marketing';
    if (pref?.email === false || pref?.[category] === false) { await ref.set({ status: 'suppressed', retryPayload: FieldValue.delete(), updatedAt: Date.now() }, { merge: true }); return; }
  }
  const key = process.env.RESEND_API_KEY || '';
  const enabled = process.env.RESEND_EMAILS_ENABLED === 'true';
  const from = process.env.RESEND_FROM_EMAIL || '';
  const email = input.to;
  const prefsUrl = input.uid && process.env.NEXT_PUBLIC_SITE_URL
    ? `${process.env.NEXT_PUBLIC_SITE_URL}/api/email/unsubscribe?uid=${encodeURIComponent(input.uid)}&email=${encodeURIComponent(email)}&token=${preferenceToken(input.uid, email)}` : undefined;
  const { html, text } = renderEmail(serializableContent, input.marketing ? prefsUrl : undefined);
  const unsubscribeHeader = prefsUrl ? { 'List-Unsubscribe': `<${prefsUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {};
  const payload = { from: from || 'Path to Pro <notifications@fortnitepathtopro.com>', to: adminTest ? [testRecipient] : [email], subject: input.subject, html, text, ...(Object.keys(unsubscribeHeader).length ? { headers: unsubscribeHeader } : {}) };
  if (!enabled || !key || !from || (adminTest && !input.previewTest)) {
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
