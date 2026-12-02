/** Classify without changing access. Ownership must be established by an immutable UID mapping. */
export function classifyPayment(record, evidence, uid) {
  if (record.entitlementKind === 'manual_grant') return { outcome: 'preserve_manual_grant', proposedWrite: false };
  if (evidence?.error) return { outcome: 'review_stripe_unavailable', proposedWrite: false };
  if (!evidence) return { outcome: 'review_missing_stripe_reference', proposedWrite: false };
  if (!uid || evidence.ownerUid !== uid) return { outcome: 'review_unverified_owner', proposedWrite: false };
  if (evidence.type === 'subscription') {
    if (['active', 'trialing'].includes(evidence.status)) return { outcome: 'verified_subscription', proposedWrite: false };
    return { outcome: 'review_inactive_subscription', proposedWrite: false };
  }
  if (evidence.type === 'payment') {
    if (evidence.disputed || evidence.refunded > 0) return { outcome: 'review_refund_or_dispute', proposedWrite: false };
    if (evidence.status === 'succeeded') return { outcome: 'verified_payment', proposedWrite: false };
    return { outcome: 'review_unpaid_payment', proposedWrite: false };
  }
  return { outcome: 'review_unsupported_evidence', proposedWrite: false };
}
