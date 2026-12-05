import 'server-only';
import { emailFrom, sendEmail } from './resend';

/** Call from the authoritative coaching checkout/booking confirmation handler. */
export async function sendCoachingPackagePurchase(input: { eventId: string; customerEmail: string; customerName: string; packageName: string; amount: string; paymentReference: string; customerUid?: string }) {
  const to = emailFrom(input.customerEmail);
  if (!to) throw new Error('Coaching customer email is invalid.');
  const details = { Package: input.packageName, Amount: input.amount, Payment: input.paymentReference };
  const content = { title: 'Your coaching package is confirmed', intro: `Thanks, ${input.customerName}. Your coaching package purchase is confirmed.`, details, kind: 'coaching' as const };
  await sendEmail({ id: `coaching_${input.eventId}_customer`, to, ...(input.customerUid ? { uid: input.customerUid } : {}), subject: 'Your Path to Pro coaching package is confirmed', content });
  const admin = emailFrom(process.env.DECKZEE_EMAIL);
  if (admin) await sendEmail({ id: `coaching_${input.eventId}_deckzee`, to: admin, subject: 'A coaching package was purchased', content: { ...content, title: 'A coaching package was purchased', intro: `${input.customerName} (${to}) purchased a coaching package.`, details: { Customer: `${input.customerName} (${to})`, ...details } } });
}
