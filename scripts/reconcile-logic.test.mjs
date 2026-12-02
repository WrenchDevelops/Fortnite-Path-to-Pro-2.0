import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { classifyPayment } from './reconcile-logic.mjs';

test('manual grants are preserved regardless of Stripe availability', () => {
  assert.deepEqual(classifyPayment({ entitlementKind: 'manual_grant' }, { error: true }, 'owner'), { outcome: 'preserve_manual_grant', proposedWrite: false });
});
test('only exact trusted ownership can verify a paid purchase', () => {
  assert.equal(classifyPayment({}, { type: 'payment', ownerUid: 'other', status: 'succeeded', refunded: 0 }, 'owner').outcome, 'review_unverified_owner');
  assert.equal(classifyPayment({}, { type: 'payment', ownerUid: 'owner', status: 'succeeded', refunded: 0 }, 'owner').outcome, 'verified_payment');
  assert.equal(classifyPayment({}, { type: 'payment', ownerUid: 'owner', status: 'succeeded', refunded: 1 }, 'owner').outcome, 'review_refund_or_dispute');
});
test('subscriptions and missing data never cause automatic writes', () => {
  assert.deepEqual(classifyPayment({}, { type: 'subscription', ownerUid: 'owner', status: 'canceled' }, 'owner'), { outcome: 'review_inactive_subscription', proposedWrite: false });
  assert.equal(classifyPayment({}, null, 'owner').outcome, 'review_missing_stripe_reference');
  assert.equal(classifyPayment({}, { error: true }, 'owner').outcome, 'review_stripe_unavailable');
});
