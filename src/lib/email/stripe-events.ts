import 'server-only';
import type Stripe from 'stripe';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { stripeClient } from '../payments/stripe-server';
import { emailFrom, sendEmail } from './resend';
import { siteAsset } from '../site-assets';
import { getClassroom } from '../masterclasses-server';
import { masterclassTrailers } from '../masterclass-catalog';
import { premiumMembership } from '../premium-membership';

const courseArt: Record<string, { image: string; name: string; slug?: 'beginner' | 'intermediate' | 'advanced' | 'fighting' }> = {
  bs64jytqsop75zzV5FKr: { image: siteAsset('/masterclasses/beginner.png'), name: 'Beginner', slug: 'beginner' },
  YptLrG7dRXf5As19GEks: { image: siteAsset('/masterclasses/intermediate.png'), name: 'Intermediate', slug: 'intermediate' },
  P2HYKXsPngTDxPyidPzs: { image: siteAsset('/masterclasses/advanced.png'), name: 'Advanced', slug: 'advanced' },
  tO4MriPtFjmoksUbpXdQ: { image: siteAsset('/discover/fighting.png'), name: 'Fighting', slug: 'fighting' },
  'premium-membership': { image: siteAsset('/discover/masterclasses.png'), name: 'Path to Pro Premium' },
};

const money = (cents: number | null, currency = 'usd') => typeof cents === 'number' ? new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100) : 'See receipt';
function storedDate(value: unknown) {
  const millis = typeof value === 'number' ? value : value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function' ? value.toMillis() : null;
  return typeof millis === 'number' && Number.isFinite(millis) ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(millis)) : undefined;
}

async function subscriptionEmailData(db: FirebaseFirestore.Firestore, subscriptionId: string) {
  const snapshot = await db.collectionGroup('payments').where('stripeSubscriptionId', '==', subscriptionId).limit(10).get().catch(() => null);
  const records = snapshot?.docs.map(doc => doc.data()) || [];
  const products = [...new Set(records.flatMap(record => typeof record.courseId === 'string' ? [record.courseId] : []))].map(courseId => ({ courseId, product: courseArt[courseId] })).filter(item => item.product);
  const activeUntil = records.map(record => storedDate(record.accessEndsAt)).find(Boolean);
  const graceUntil = records.map(record => storedDate(record.gracePeriodEndsAt)).find(Boolean);
  return { products, activeUntil, graceUntil };
}

export async function sendStripeEventEmail(event: Stripe.Event) {
  const db = getFirestore(getFirebaseAdminApp());
  const stripe = stripeClient();
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const stub = event.data.object as Stripe.Checkout.Session;
    const session = await stripe.checkout.sessions.retrieve(stub.id);
    const intentId = session.client_reference_id;
    if (!intentId || !['paid', 'no_payment_required'].includes(session.payment_status || '')) return;
    const intent = await db.collection('paymentCheckoutIntents').doc(intentId).get();
    const data = intent.data();
    if (!data || typeof data.uid !== 'string' || !Array.isArray(data.entries)) return;
    const [auth, user] = await Promise.all([import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(data.uid)), db.collection('users').doc(data.uid).get()]);
    const recipient = emailFrom(session.customer_details?.email || auth.email);
    if (!recipient) return;
    const entries = data.entries as Array<{ key?: string; courseId?: string }>;
    const productNames = entries.map(item => courseArt[item.courseId || '']?.name || (typeof item.key === 'string' ? item.key.replace(/[:_-]/g, ' ') : 'Path to Pro product')).join(', ');
    const productArt = entries.length === 1 ? courseArt[entries[0].courseId || ''] : undefined;
    const purchasedItems = [...new Map(entries.map(item => [item.courseId || item.key || '', item])).values()];
    const productSections = purchasedItems.flatMap(item => {
      const art = courseArt[item.courseId || ''];
      if (!art) return [];
      const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
      return [{ title: art.name, body: art.slug ? 'Your Masterclass is now in your learning library.' : 'Your Premium membership is active across Path to Pro.', image: art.image, imageAlt: `${art.name} artwork`, url: `${base}${art.slug ? `/learn/${art.slug}` : '/premium'}` }];
    });
    const accountAvatar = typeof user.get('avatar') === 'string' ? user.get('avatar') as string : undefined;
    const purchaseDate = typeof session.created === 'number' && Number.isFinite(session.created) ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(session.created * 1000)) : undefined;
    const details = { Product: productNames, Total: money(session.amount_total, session.currency || 'usd'), ...(purchaseDate ? { 'Purchase date': purchaseDate } : {}), 'Order reference': session.id };
    const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
    const productUrl = productArt?.slug ? `${base}/learn/${productArt.slug}` : productArt?.name === 'Path to Pro Premium' ? `${base}/premium` : `${base}/settings/billing`;
    const content = { title: 'Your purchase is confirmed', intro: `Thanks for choosing Path to Pro, ${String(user.get('displayName') || 'player')}. Your purchase is ready in your account.`, recipientName: String(user.get('displayName') || ''), recipientAvatar: accountAvatar, image: productArt?.image, imageAlt: productArt ? `${productArt.name} artwork` : 'Fortnite Path to Pro', sections: productSections, details, action: { label: productArt?.slug ? 'Start learning' : productArt ? 'Explore Premium' : 'View order', url: productUrl }, kind: 'purchase' as const };
    await sendEmail({ id: `stripe_checkout_${session.id}_customer`, to: recipient, uid: data.uid, subject: 'Your Path to Pro purchase is confirmed', content });
    const admin = emailFrom(process.env.DECKZEE_EMAIL);
    if (admin) await sendEmail({ id: `stripe_checkout_${session.id}_deckzee`, to: admin, subject: 'New Path to Pro purchase', content: { ...content, title: 'A product was purchased', intro: `Customer: ${auth.displayName || user.get('displayName') || recipient} (${recipient})`, details: { ...details, Customer: recipient } } });
    for (const entry of entries) {
      if (entry.courseId === 'premium-membership') await sendEmail({ id: `stripe_checkout_${session.id}_premium`, to: recipient, uid: data.uid, subject: 'Path to Pro Premium is active', content: { ...content, title: 'Premium is active', intro: `Welcome to Premium, ${String(user.get('displayName') || 'player')}. Your membership is ready to use.`, image: siteAsset('/discover/masterclasses.png'), imageAlt: 'Path to Pro Masterclasses', sections: premiumMembership.benefits.map(benefit => ({ title: benefit.title, body: benefit.description, url: `${base}/premium` })), action: { label: 'Explore Premium', url: `${base}/premium` }, kind: 'premium' } });
      else if (entry.courseId) { const art = courseArt[entry.courseId]; const classroom = art?.slug ? await getClassroom(art.slug) : null; const lessons = classroom?.modules.flatMap(module => module.lessons).slice(0, 3) || []; const trailerId = art?.slug ? masterclassTrailers[art.slug] : undefined; const classUrl = art?.slug ? `${base}/${art.slug}` : `${base}/discover`; const learnUrl = art?.slug ? `${base}/learn/${art.slug}` : classUrl; await sendEmail({ id: `stripe_checkout_${session.id}_class_${entry.courseId}`, to: recipient, uid: data.uid, subject: `${art?.name || 'Masterclass'} access is ready`, content: { ...content, title: 'Your Masterclass is ready', intro: `Your ${art?.name || 'purchased'} learning content is ready in Path to Pro.`, image: art?.image, imageAlt: `${art?.name || 'Masterclass'} artwork`, details: { Masterclass: art?.name || productNames }, sections: lessons.map(lesson => ({ title: lesson.title, body: lesson.section || `${art?.name || 'Masterclass'} lesson`, ...(lesson.thumbnail ? { image: lesson.thumbnail, imageAlt: `${lesson.title} lesson thumbnail` } : {}) })), videoUrl: trailerId ? classUrl : undefined, videoImage: trailerId ? `https://img.youtube.com/vi/${trailerId}/hqdefault.jpg` : undefined, action: { label: 'Start learning', url: learnUrl }, kind: 'masterclass' } }); }
    }
    return;
  }
  if (event.type === 'invoice.paid' || event.type === 'invoice.payment_succeeded' || event.type === 'invoice.payment_failed') {
    const invoice = await stripe.invoices.retrieve((event.data.object as Stripe.Invoice).id);
    if (event.type !== 'invoice.payment_failed' && invoice.billing_reason !== 'subscription_cycle') return;
    const subscriptionId = typeof invoice.parent?.subscription_details?.subscription === 'string' ? invoice.parent.subscription_details.subscription : invoice.parent?.subscription_details?.subscription?.id;
    if (!subscriptionId) return;
    const owner = await db.collection('paymentSubscriptions').doc(subscriptionId).get();
    const legacy = owner.exists ? null : await db.collectionGroup('payments').where('stripeSubscriptionId', '==', subscriptionId).limit(1).get();
    const uid = owner.get('uid') || legacy?.docs[0]?.ref.parent.parent?.id;
    if (typeof uid !== 'string') return;
    const [auth, user] = await Promise.all([import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(uid)), db.collection('users').doc(uid).get()]);
    const to = emailFrom(invoice.customer_email || auth.email);
    if (!to) return;
    const { products, activeUntil, graceUntil } = await subscriptionEmailData(db, subscriptionId);
    const failed = event.type === 'invoice.payment_failed';
    const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
    const productNames = products.map(item => item.product!.name).join(', ') || 'Path to Pro subscription';
    const premium = products.some(item => item.courseId === 'premium-membership');
    const sections = premium ? premiumMembership.benefits.map(benefit => ({ title: benefit.title, body: benefit.description, url: `${base}/premium` })) : products.map(item => ({ title: item.product!.name, body: 'Your Masterclass subscription remains active in your learning library.', image: item.product!.image, imageAlt: `${item.product!.name} artwork`, url: item.product!.slug ? `${base}/learn/${item.product!.slug}` : `${base}/settings/billing` }));
    const content = { title: failed ? 'Payment needs attention' : 'Your subscription renewed', intro: failed ? `We could not process your latest payment for ${productNames}. Update your payment method${graceUntil ? `; access remains active through ${graceUntil}` : ' to keep access'}.` : `Thanks, ${String(user.get('displayName') || 'player')}. Your ${productNames} subscription has renewed.`, recipientName: String(user.get('displayName') || ''), image: products.length === 1 ? products[0].product!.image : siteAsset('/discover/masterclasses.png'), imageAlt: `${productNames} artwork`, sections, details: { Subscription: productNames, Amount: money(invoice.amount_due, invoice.currency), ...(failed && graceUntil ? { 'Grace period through': graceUntil } : !failed && activeUntil ? { 'Next billing date': activeUntil } : {}), Invoice: invoice.number || invoice.id }, action: { label: failed ? 'Update payment method' : 'Manage membership', url: `${base}/settings/billing` }, kind: failed ? 'payment-failed' as const : 'renewal' as const };
    await sendEmail({ id: failed ? `stripe_${event.id}_customer` : `stripe_invoice_${invoice.id}_renewal`, to, uid, subject: failed ? 'Action needed for your Path to Pro membership' : 'Your Path to Pro membership renewed', content });
    return;
  }
  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription;
    const owner = await db.collection('paymentSubscriptions').doc(sub.id).get();
    const uid = owner.get('uid');
    if (typeof uid !== 'string') return;
    const auth = await import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(uid));
    const to = emailFrom(auth.email);
    if (to) { const data = await subscriptionEmailData(db, sub.id); const end = sub.items?.data?.[0]?.current_period_end; const endDate = typeof end === 'number' ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(end * 1000)) : data.activeUntil || 'Your subscription end date'; const productNames = data.products.map(item => item.product!.name).join(', ') || 'Path to Pro subscription'; await sendEmail({ id: `stripe_${event.id}_customer`, to, uid, subject: 'Your Path to Pro subscription ended', content: { title: 'Your subscription has ended', intro: `Your ${productNames} subscription has ended. Access to the included products is no longer active. You can reactivate at any time.`, image: data.products.length === 1 ? data.products[0].product!.image : siteAsset('/discover/masterclasses.png'), imageAlt: `${productNames} artwork`, details: { Subscription: productNames, 'Access ended': endDate }, action: { label: 'Reactivate subscription', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/settings/billing` }, kind: 'cancellation' } }); }
  }
  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object as Stripe.Subscription;
    const previous = (event.data as unknown as { previous_attributes?: Record<string, unknown> }).previous_attributes || {};
    if (sub.cancel_at_period_end !== true || previous.cancel_at_period_end === true) return;
    const owner = await db.collection('paymentSubscriptions').doc(sub.id).get();
    const uid = owner.get('uid');
    if (typeof uid !== 'string') return;
    const auth = await import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(uid));
    const to = emailFrom(auth.email);
    if (to) { const data = await subscriptionEmailData(db, sub.id); const end = sub.items?.data?.[0]?.current_period_end; const endDate = typeof end === 'number' ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(end * 1000)) : data.activeUntil || 'your current billing period end'; const productNames = data.products.map(item => item.product!.name).join(', ') || 'Path to Pro subscription'; await sendEmail({ id: `stripe_${event.id}_customer`, to, uid, subject: 'Your Path to Pro subscription is set to cancel', content: { title: 'Cancellation scheduled', intro: `Your ${productNames} subscription stays active through ${endDate}. After that, access to the included products ends.`, image: data.products.length === 1 ? data.products[0].product!.image : siteAsset('/discover/masterclasses.png'), imageAlt: `${productNames} artwork`, details: { Subscription: productNames, 'Access through': endDate, 'After that': 'Access to the included products ends' }, action: { label: 'Reactivate subscription', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/settings/billing` }, kind: 'cancellation' } }); }
  }
}
