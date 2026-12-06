import 'server-only';
import { emailFrom, sendEmail } from './resend';
import { siteAsset } from '../site-assets';

/** Call from the authoritative coaching checkout/booking confirmation handler. */
export async function sendCoachingPackagePurchase(input: { eventId: string; customerEmail: string; customerName: string; packageName: string; amount: string; paymentReference: string; customerUid?: string }) {
  const to = emailFrom(input.customerEmail);
  if (!to) throw new Error('Coaching customer email is invalid.');
  const details = { Package: input.packageName, Amount: input.amount, Payment: input.paymentReference };
  const content = { title: 'Your coaching package is confirmed', intro: `Thanks, ${input.customerName}. Your coaching package purchase is confirmed. Head to Coaching to review the package and next steps.`, recipientName: input.customerName, details, sections: [{ title: 'Your coach', body: 'Coaching with Deckzee', image: siteAsset('/creators/deckzee.png'), imageAlt: 'Deckzee, Path to Pro coach' }, { title: 'Your next step', body: 'Open Coaching in your account to review your package and available next steps.', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/coaching` }], action: { label: 'Manage coaching', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/coaching` }, kind: 'coaching' as const };
  await sendEmail({ id: `coaching_${input.eventId}_customer`, to, ...(input.customerUid ? { uid: input.customerUid } : {}), subject: 'Your Path to Pro coaching package is confirmed', content });
  const admin = emailFrom(process.env.DECKZEE_EMAIL);
  if (admin) await sendEmail({ id: `coaching_${input.eventId}_deckzee`, to: admin, subject: 'A coaching package was purchased', content: { ...content, title: 'A coaching package was purchased', intro: `${input.customerName} (${to}) purchased a coaching package.`, details: { Customer: `${input.customerName} (${to})`, ...details } } });
}
