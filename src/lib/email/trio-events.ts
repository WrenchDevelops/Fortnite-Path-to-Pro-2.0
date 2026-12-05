import 'server-only';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { readAccount } from '../account/server';
import { emailFrom, sendEmail } from './resend';

export async function sendTrioActionEmail(actorUid: string, result: Record<string, unknown>) {
  const db = getFirestore(getFirebaseAdminApp());
  const auth = getAuth(getFirebaseAdminApp());
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
  if (result.action === 'invite' && typeof result.invitedUid === 'string') {
    const [invitee, inviter] = await Promise.all([auth.getUser(result.invitedUid), readAccount(actorUid)]);
    const to = emailFrom(invitee.email);
    if (!to) return;
    const inviterName = inviter?.displayName || inviter?.username || 'A player';
    await sendEmail({ id: `trio_invite_${result.trioId}_${result.invitedUid}_${result.inviteCreatedAt}`, to, uid: result.invitedUid, subject: `${inviterName} invited you to join a trio`, marketing: true, content: { title: 'You have a trio invitation', intro: `${inviterName} wants you to join their Fortnite trio.`, action: { label: 'View invitation', url: `${base}/settings/trio` }, kind: 'trio-invitation' } });
  }
  if (result.action === 'accept' && typeof result.trioId === 'string' && Array.isArray(result.memberIds)) {
    const members = (result.memberIds as unknown[]).filter((value): value is string => typeof value === 'string' && value !== actorUid);
    const accepted = await readAccount(actorUid);
    const acceptedName = accepted?.displayName || accepted?.username || 'A player';
    await Promise.all(members.map(async uid => {
      const user = await auth.getUser(uid);
      const to = emailFrom(user.email);
      if (!to) return;
      await sendEmail({ id: `trio_accepted_${result.trioId}_${actorUid}_${result.acceptedAt}_${uid}`, to, uid, subject: `${acceptedName} joined your trio`, marketing: true, content: { title: 'A player accepted the trio invitation', intro: `${acceptedName} joined your Fortnite trio.`, action: { label: 'Open your trio', url: `${base}/settings/trio` }, kind: 'trio-accepted' } });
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
  const senderName = sender?.displayName || sender?.username || 'A player';
  await sendEmail({ id: `trio_finder_invite_${requestId}`, to, uid: recipientUid as string, subject: `${senderName} invited you to their Fortnite trio`, marketing: true, content: { title: 'You have a Trio Finder invitation', intro: `${senderName} invited you to join their trio on Path to Pro.`, action: { label: 'View invitation', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/discover` }, kind: 'trio-invitation' } });
}

export async function sendFinderAcceptedEmail(requestId: string) {
  const snapshot = await getFirestore(getFirebaseAdminApp()).collection('chatRequests').doc(requestId).get();
  const data = snapshot.data();
  const senderUid = (data?.sender as { uid?: unknown } | undefined)?.uid;
  const recipientUid = (data?.recipient as { uid?: unknown } | undefined)?.uid;
  if (data?.kind !== 'trio' || typeof senderUid !== 'string' || typeof recipientUid !== 'string') return;
  const [sender, recipient] = await Promise.all([getAuth(getFirebaseAdminApp()).getUser(senderUid), getAuth(getFirebaseAdminApp()).getUser(recipientUid)]);
  const [senderEmail, recipientEmail, recipientProfile] = [emailFrom(sender.email), emailFrom(recipient.email), await readAccount(recipientUid)];
  const recipientName = recipientProfile?.displayName || recipientProfile?.username || 'A player';
  if (senderEmail) await sendEmail({ id: `trio_finder_accepted_${requestId}_sender`, to: senderEmail, uid: senderUid, subject: `${recipientName} accepted your trio invitation`, marketing: true, content: { title: 'Your trio invitation was accepted', intro: `${recipientName} accepted your invitation to join your trio.`, action: { label: 'Open Trio Finder', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/discover` }, kind: 'trio-accepted' } });
  if (recipientEmail) await sendEmail({ id: `trio_finder_accepted_${requestId}_recipient`, to: recipientEmail, uid: recipientUid, subject: 'You joined a Fortnite trio', marketing: true, content: { title: 'You joined a trio', intro: `You accepted ${recipientName}'s trio invitation.`, action: { label: 'Open Trio Finder', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/discover` }, kind: 'trio-accepted' } });
}
