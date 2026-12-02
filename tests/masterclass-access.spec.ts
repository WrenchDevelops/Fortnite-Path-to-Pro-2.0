import { expect, test } from '@playwright/test';
import { accessForCourse, hasCourseAccess } from '../src/lib/masterclass-access';

const courseId = 'bs64jytqsop75zzV5FKr';
const now = Date.parse('2026-06-01T00:00:00.000Z');

test('existing customers keep access for confirmed purchases and active subscriptions', () => {
  const shapes = [
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
    { courseId, entitlementKind: 'manual_grant', reconciliationStatus: 'confirmed' },
    { courseId, entitlementKind: 'manual_grant', reconciliationStatus: 'confirmed', accessEndsAt: now + 1000 },
    { productId: courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
    { stableProductId: courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
    { courseId, entitlementKind: 'one_time' },
    { courseId, lifecycleStatus: 'active', stripeSubscriptionId: 'sub_123' },
    { courseId, lifecycleStatus: 'active' },
    { courseId, lifecycleStatus: 'trialing', stripeSubscriptionId: 'sub_trial' },
    { courseId, stripeSubscriptionId: 'sub_only', expiresAt: now + 86_400_000 },
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed', roomType: 'trio' },
    { courseId, lifecycleStatus: 'active', stripeSubscriptionId: 'sub_trio', roomType: 'trio' },
  ] as const;

  for (const payment of shapes) {
    const state = accessForCourse(courseId, [payment], now);
    expect(hasCourseAccess(state), JSON.stringify(payment)).toBe(true);
  }
});

test('confirmed one-time purchases outrank expired subscriptions for the same course', () => {
  expect(accessForCourse(courseId, [
    { courseId, lifecycleStatus: 'expired', stripeSubscriptionId: 'sub_old', expiresAt: now - 1 },
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
  ], now)).toBe('owned');

  expect(accessForCourse(courseId, [
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed', expiresAt: now - 1 },
  ], now)).toBe('owned');
});

test('revoked, pending, and unmatched payment ids do not unlock content', () => {
  expect(accessForCourse(courseId, [{ courseId, entitlementKind: 'manual_grant', reconciliationStatus: 'confirmed', accessEndsAt: now - 1 }], now)).toBe('expired');
  expect(accessForCourse(courseId, [{ courseId, entitlementKind: 'manual_grant', reconciliationStatus: 'pending' }], now)).toBe('none');
  expect(accessForCourse(courseId, [
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'pending' },
  ], now)).toBe('none');

  expect(accessForCourse(courseId, [
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed', lifecycleStatus: 'revoked' },
  ], now)).toBe('expired');

  expect(accessForCourse(courseId, [
    { courseId, lifecycleStatus: 'revoked', stripeSubscriptionId: 'sub_dead' },
  ], now)).toBe('expired');

  expect(accessForCourse(courseId, [
    { courseId, lifecycleStatus: 'active', stripeSubscriptionId: 'sub_ended', expiresAt: now - 1 },
  ], now)).toBe('expired');

  expect(accessForCourse(courseId, [
    { productId: 'price_stripe_only', entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
  ], now)).toBe('none');

  expect(accessForCourse(courseId, [
    { courseId: 'other-course', entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
  ], now)).toBe('none');

  expect(hasCourseAccess('expired')).toBe(false);
  expect(hasCourseAccess('none')).toBe(false);
});
