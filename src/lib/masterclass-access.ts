export type AccessState = 'none' | 'owned' | 'subscribed' | 'trio' | 'expired';

export type PaymentRecord = {
  courseId?: string;
  productId?: string;
  stableProductId?: string;
  entitlementKind?: string;
  reconciliationStatus?: string;
  lifecycleStatus?: string;
  roomType?: string;
  stripeSubscriptionId?: string;
  expiresAt?: number | null;
  accessEndsAt?: number | null;
  gracePeriodEndsAt?: number | null;
};

const rank: Record<AccessState, number> = { none: 0, expired: 1, subscribed: 2, owned: 3, trio: 3 };

function matchesCourse(payment: PaymentRecord, courseId: string) {
  return payment.courseId === courseId || payment.productId === courseId || payment.stableProductId === courseId;
}

function interpret(payment: PaymentRecord, now: number): AccessState {
  const lifecycle = payment.lifecycleStatus || '';
  const revoked = ['expired', 'revoked', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused'].includes(lifecycle);
  const ends = payment.expiresAt ?? payment.accessEndsAt ?? null;
  const ended = typeof ends === 'number' && ends <= now;
  const graceEnds = payment.gracePeriodEndsAt ?? null;
  const inGracePeriod = lifecycle === 'past_due' && typeof graceEnds === 'number' && graceEnds > now;
  const trio = payment.roomType === 'trio';
  if (payment.entitlementKind === 'manual_grant') {
    if (revoked || ended) return 'expired';
    if (payment.reconciliationStatus !== 'confirmed') return 'none';
    return trio ? 'trio' : 'owned';
  }
  if (payment.entitlementKind === 'one_time') {
    if (revoked) return 'expired';
    if (payment.reconciliationStatus && payment.reconciliationStatus !== 'confirmed') return 'none';
    return trio ? 'trio' : 'owned';
  }
  const subscription = Boolean(payment.stripeSubscriptionId) || lifecycle === 'active' || lifecycle === 'trialing';
  if (revoked || (ended && subscription && !inGracePeriod)) return 'expired';
  if (inGracePeriod) return trio ? 'trio' : 'subscribed';
  if (subscription && !ended) return trio ? 'trio' : 'subscribed';
  return 'none';
}

/** Best current entitlement for one course. Expired only wins when nothing active remains. */
export function accessForCourse(courseId: string, payments: PaymentRecord[], now = Date.now()): AccessState {
  let best: AccessState = 'none';
  for (const payment of payments) {
    if (!matchesCourse(payment, courseId)) continue;
    const next = interpret(payment, now);
    if (rank[next] > rank[best]) best = next;
  }
  return best;
}

export function hasCourseAccess(state: AccessState) {
  return state === 'owned' || state === 'subscribed' || state === 'trio';
}
