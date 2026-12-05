import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../lib/account/server';
import { ChatError, block, blockedAccounts, unblock, markNotificationsRead, markRead, pairStatus, report, requestChat, requestTrioInvite, respond, sendMessage } from '../../../lib/chat/server';
import { sendFinderAcceptedEmail, sendFinderInvitationEmail } from '../../../lib/email/trio-events';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function fail(error: unknown) {
  if (error instanceof ChatError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('Chat request failed', error instanceof Error ? error.message : 'Unknown error');
  return NextResponse.json({ error: 'Chat is temporarily unavailable. Try again.' }, { status: 503 });
}
export async function GET(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in to use chat.' }, { status: 401 });
    const url = new URL(request.url);
    if (url.searchParams.get('blocked') === '1') return NextResponse.json({ accounts: await blockedAccounts(user.uid) }, { headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json(await pairStatus(user.uid, url.searchParams.get('username') || ''), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return fail(error); }
}
export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in to use chat.' }, { status: 401 });
    const length = Number(request.headers.get('content-length') || 0);
    if (length > 8192) throw new ChatError('Request is too large.', 413);
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 8192) throw new ChatError('Request is too large.', 413);
    let data: Record<string, unknown>;
    try { data = JSON.parse(raw); } catch { throw new ChatError('Invalid request.'); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ChatError('Invalid request.');
    const action = data.action;
    let result: unknown;
    if (action === 'request') result = await requestChat(user.uid, data.username);
    else if (action === 'trio-invite') { result = await requestTrioInvite(user.uid, data.username); const id = (result as { id?: string }).id; if (id) await sendFinderInvitationEmail(user.uid, id).catch(error => console.error('Trio Finder invitation email failed', error instanceof Error ? error.message : 'Unknown error')); }
    else if (action === 'accept' || action === 'decline' || action === 'cancel') { result = await respond(user.uid, data.id, action); if (action === 'accept' && typeof data.id === 'string') await sendFinderAcceptedEmail(data.id).catch(error => console.error('Trio Finder acceptance email failed', error instanceof Error ? error.message : 'Unknown error')); }
    else if (action === 'send') result = await sendMessage(user.uid, data.id, data.text);
    else if (action === 'read') result = await markRead(user.uid, data.id, data.sequence, data.messageId);
    else if (action === 'block') result = await block(user.uid, data.id);
    else if (action === 'unblock') result = await unblock(user.uid, data.username);
    else if (action === 'report') result = await report(user.uid, data.id, data.reason, data.category, data.evidenceKeys, data.evidenceUrl, data.messageId);
    else if (action === 'read-notifications') result = await markNotificationsRead(user.uid);
    else throw new ChatError('Invalid request.');
    return NextResponse.json({ ok: true, result: result || null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return fail(error); }
}
