import { expect, test } from '@playwright/test';
import Stripe from 'stripe';
import { resolveSelections } from '../src/lib/payments/catalog';
import { accessForCourse, hasCourseAccess } from '../src/lib/masterclass-access';

test('server catalog rejects forged products, duplicate items and incompatible billing', () => {
  expect(resolveSelections([{ slug: 'beginner', billing: 'monthly', price: 1 }])[0].amount).toBe(1500);
  expect(resolveSelections([{ slug: 'fighting' }])[0].amount).toBe(10000);
  expect(resolveSelections([{ slug: 'premium-membership', billing: 'monthly' }])[0].amount).toBe(1000);
  expect(() => resolveSelections([{ slug: 'beginner', billing: 'monthly' }, { slug: 'beginner', billing: 'yearly' }])).toThrow();
  expect(() => resolveSelections([{ slug: 'unknown', billing: 'monthly' }])).toThrow();
  expect(() => resolveSelections([{ slug: 'beginner', billing: 'monthly' }, { slug: 'intermediate', billing: 'yearly' }])).toThrow();
  expect(() => resolveSelections([{ slug: 'fighting' }, { slug: 'beginner', billing: 'monthly' }])).toThrow();
});

test('subscription states do not accidentally grant unpaid access and legacy purchases survive', () => {
  const courseId = 'course';
  for (const status of ['incomplete', 'incomplete_expired', 'unpaid', 'paused', 'canceled', 'revoked']) {
    expect(hasCourseAccess(accessForCourse(courseId, [{ courseId, stripeSubscriptionId: 'sub_test', lifecycleStatus: status }]))).toBe(false);
  }
  expect(hasCourseAccess(accessForCourse(courseId, [{ courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' }, { courseId, stripeSubscriptionId: 'sub_test', lifecycleStatus: 'revoked' }]))).toBe(true);
  expect(hasCourseAccess(accessForCourse(courseId, [{ courseId, stripeSubscriptionId: 'sub_legacy', expiresAt: Date.now() + 10000 }]))).toBe(true);
});

test('mocked Stripe webhook signatures reject tampered payloads', () => {
  const stripe = new Stripe('sk_test_dummy');
  const secret = 'whsec_test_only';
  const payload = JSON.stringify({ id: 'evt_mock', object: 'event', type: 'checkout.session.completed', data: { object: { id: 'cs_mock' } } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  expect(stripe.webhooks.constructEvent(payload, signature, secret).id).toBe('evt_mock');
  expect(() => stripe.webhooks.constructEvent(`${payload} `, signature, secret)).toThrow();
});
