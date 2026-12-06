import 'server-only';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { readAccount } from '../account/server';
import { emailFrom, sendEmail } from './resend';
import { siteAsset } from '../site-assets';

const playerName = (profile: { displayName?: string; username?: string } | null | undefined) => profile?.displayName || (profile?.username ? `@${profile.username}` : 'A Path to Pro player');
const playerDetails = (profile: Awaited<ReturnType<typeof readAccount>>) => ({ ...(profile?.powerRanking ? { PR: profile.powerRanking } : {}), ...(profile?.region ? { Region: profile.region } : {}), ...(profile?.mainRole ? { 'Competitive role': profile.mainRole } : {}) });

export async function sendTrioActionEmail(actorUid: string, result: Record<string, unknown>) {
  const db = getFirestore(getFirebaseAdminApp());
  const auth = getAuth(getFirebaseAdminApp());
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
  if (result.action === 'invite' && typeof result.invitedUid === 'string') {
    const [invitee, inviter] = await Promise.all([auth.getUser(result.invitedUid), readAccount(actorUid)]);
    const to = emailFrom(invitee.email);
    if (!to) return;
    const inviterName = playerName(inviter);
    const team = await db.collection('lockedTrios').doc(String(result.trioId)).get().catch(() => null);
    const teammateIds = team?.exists && Array.isArray(team.get('members')) ? (team.get('members') as unknown[]).filter((id): id is string => typeof id === 'string').slice(0, 3) : [];
    const teammates = await Promise.all(teammateIds.map(id => readAccount(id)));
    const roster = teammates.map(profile => ({ name: playerName(profile), username: profile?.username || undefined, avatar: profile?.avatar || undefined, status: 'TRIO MEMBER' }));
    await sendEmail({ id: `trio_invite_${result.trioId}_${result.invitedUid}_${result.inviteCreatedAt}`, to, uid: result.invitedUid, subject: `${inviterName} invited you to join a trio`, marketing: true, content: { title: 'Your trio has a spot for you', intro: `${inviterName} wants you to join their Fortnite trio. Here’s the player who sent the invite.`, recipientName: inviterName, recipientAvatar: inviter?.avatar, image: siteAsset('/discover/trio.jpg'), imageAlt: 'Path to Pro Trio Finder', details: playerDetails(inviter), roster: roster.length ? roster : undefined, action: { label: 'View invitation', url: `${base}/settings/trio` }, kind: 'trio-invitation' } });
  }
  if (result.action === 'accept' && typeof result.trioId === 'string' && Array.isArray(result.memberIds)) {
    const members = (result.memberIds as unknown[]).filter((value): value is string => typeof value === 'string' && value !== actorUid);
    const accepted = await readAccount(actorUid);
    const acceptedName = playerName(accepted);
    const team = await db.collection('lockedTrios').doc(result.trioId).get().catch(() => null);
    const locked = team?.get('locked') === true;
    const rosterProfiles = await Promise.all((result.memberIds as string[]).slice(0, 3).map(id => readAccount(id)));
    const roster: Array<{ name: string; username?: string; avatar?: string; status?: string }> = rosterProfiles.map(profile => profile ? { name: playerName(profile), username: profile.username || undefined, avatar: profile.avatar || undefined, status: 'TRIO MEMBER' } : { name: 'Open slot', status: 'Open slot' });
    while (roster.length < 3) roster.push({ name: 'Open slot', status: 'Open slot' });
    await Promise.all(members.map(async uid => {
      const user = await auth.getUser(uid);
      const to = emailFrom(user.email);
      if (!to) return;
      await sendEmail({ id: `trio_accepted_${result.trioId}_${actorUid}_${result.acceptedAt}_${uid}`, to, uid, subject: `${acceptedName} joined your trio`, marketing: true, content: { title: locked && roster.length === 3 && roster.every(player => player.status === 'TRIO MEMBER') ? 'Your trio is complete and locked' : 'A player joined your trio', intro: `${acceptedName} joined your Fortnite trio. Here’s the current roster.`, image: siteAsset('/discover/trio.jpg'), imageAlt: 'Path to Pro Trio Finder', details: { Roster: locked ? 'Complete · locked' : `${roster.filter(player => player.status === 'TRIO MEMBER').length} of 3 players` }, roster, action: { label: 'View your trio', url: `${base}/settings/trio` }, kind: 'trio-accepted' } });
    }));
  }
}

export async function sendFinderInvitationEmail(senderUid: string, requestId: string) {
  const db = getFirestore(getFirebaseAdminApp());
  const snapshot = await db.collection('chatRequests').doc(requestId).get();
  const data = snapshot.data();
  const recipientUid = (data?.recipient as { uid?: unknown } | undefined)?.uid;
  const recipient = typeof recipientUid === 'string' ? await getAuth(getFirebaseAdminApp()).getUser(recipientUid) : null;
  const sender = await readAccount(senderUid);
  const to = emailFrom(recipient?.email);
  if (!to || data?.kind !== 'trio') return;
  const senderName = playerName(sender);
  await sendEmail({ id: `trio_finder_invite_${requestId}`, to, uid: recipientUid as string, subject: `${senderName} invited you to their Fortnite trio`, marketing: true, content: { title: 'You have a Trio Finder invitation', intro: `${senderName} invited you to join their trio on Path to Pro.`, recipientName: senderName, recipientAvatar: sender?.avatar, image: siteAsset('/discover/trio.jpg'), imageAlt: 'Path to Pro Trio Finder', details: playerDetails(sender), action: { label: 'View invitation', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/discover` }, kind: 'trio-invitation' } });
}

export async function sendFinderAcceptedEmail(requestId: string) {
  const snapshot = await getFirestore(getFirebaseAdminApp()).collection('chatRequests').doc(requestId).get();
  const data = snapshot.data();
  const senderUid = (data?.sender as { uid?: unknown } | undefined)?.uid;
  const recipientUid = (data?.recipient as { uid?: unknown } | undefined)?.uid;
  if (data?.kind !== 'trio' || typeof senderUid !== 'string' || typeof recipientUid !== 'string') return;
  const [sender, recipient] = await Promise.all([getAuth(getFirebaseAdminApp()).getUser(senderUid), getAuth(getFirebaseAdminApp()).getUser(recipientUid)]);
  const [senderEmail, recipientEmail, recipientProfile] = [emailFrom(sender.email), emailFrom(recipient.email), await readAccount(recipientUid)];
  const recipientName = playerName(recipientProfile);
  const senderProfile = await readAccount(senderUid);
  const roster: Array<{ name: string; username?: string; avatar?: string; status?: string }> = [senderProfile, recipientProfile].map(profile => ({ name: playerName(profile), username: profile?.username || undefined, avatar: profile?.avatar || undefined, status: 'TRIO MEMBER' }));
  roster.push({ name: 'Open slot', status: 'Open slot' });
  const content = { title: 'Your trio roster is taking shape', intro: `${recipientName} accepted the invitation. Here’s the current roster.`, image: siteAsset('/discover/trio.jpg'), imageAlt: 'Path to Pro Trio Finder', roster, action: { label: 'View your trio', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/discover` }, kind: 'trio-accepted' as const };
  if (senderEmail) await sendEmail({ id: `trio_finder_accepted_${requestId}_sender`, to: senderEmail, uid: senderUid, subject: `${recipientName} accepted your trio invitation`, marketing: true, content });
  if (recipientEmail) await sendEmail({ id: `trio_finder_accepted_${requestId}_recipient`, to: recipientEmail, uid: recipientUid, subject: 'You joined a Fortnite trio', marketing: true, content });
}
