# Stripe integration audit

Read-only audit on 2026-12-01. No Stripe objects, Firebase records, rules, or live prices were changed. `scripts/audit-payment-records.mjs` reruns the Firebase aggregate portion using the configured Admin credentials. It reads production data if those credentials point to production; verify the project before running it. It prints aggregates and course price IDs, not customer records.

## Existing integration

- This repository's checkout review is disabled and `/api/checkout` resolves existing marketing URLs; it does not create Stripe Checkout sessions. There is no Stripe SDK, webhook handler, or billing portal in this repository.
- The live Stripe account already has an enabled webhook at `www.fortnitepathtopro.com/api/stripe/webhook`, configured for Checkout completion, successful and failed invoice payments, subscription updates and deletion, and charge refunds. Its API version is `2025-11-17.clover`. It belongs to an existing application outside this checkout; replacing or duplicating its responsibilities requires understanding its writers and idempotency rules first.
- Firebase has `stripe_webhook_events`, `creatorProcessedStripeEvents`, `stripe_side_effect_outbox`, `unclaimed_purchases`, and `coachingRooms` collections. This repository does not implement the existing production payment writer or locked-trio membership lifecycle. The owner confirmed that locked-trio logic is new and will be shipped with this update.
- The checked-in Firestore rule permits any signed-in user to read and write `unclaimed_purchases`. It must not be treated as trusted payment evidence. Audit the existing writer and deployed rules, then restrict the collection to trusted server access without breaking the existing purchase-claim flow. The checked-in rules are not necessarily the deployed rules.

## Catalog

The four Firebase course documents point to the following existing live Stripe prices. Monthly and yearly course prices belong to separate Stripe products, so a mapping must use price or product IDs, not names alone.

| Item | Existing live price | USD |
| --- | --- | ---: |
| Beginner monthly | `price_1SZJJXENRiU5OaK0PKduPinv` | 15/month |
| Beginner yearly | `price_1SZJJYENRiU5OaK0m5LOoagb` | 150/year |
| Intermediate monthly | `price_1SZJlyENRiU5OaK0xnQG2wXQ` | 25/month |
| Intermediate yearly | `price_1SZJlzENRiU5OaK0TAeYfFOC` | 250/year |
| Advanced monthly | `price_1SZJrnENRiU5OaK0BgO94m0m` | 50/month |
| Advanced yearly | `price_1SZJrwENRiU5OaK03gGKb8Xq` | 500/year |
| Fighting | `price_1SxyCaENRiU5OaK0R1BPZAa6` | 100 one-time |
| Coaching Basic | `price_1SuIBpENRiU5OaK0n81PgFoJ` | 500 one-time |
| Coaching Advanced | `price_1SuICeENRiU5OaK0MEvPAwZy` | 2,500 one-time |

No Premium membership product appeared in the live product listing. An inactive Advanced product also exists; its price remains active, so verify both product and price status. Prices are environment-specific and the IDs above must not be used in test mode. Do not create a Premium product or alter live prices without confirming the intended catalog and setup.

## Firebase records and access

The read-only collection-group audit found 457 payment records: 221 with `reconciliationStatus: confirmed`, 236 without that field, and 26 marked `manual_grant`. There were 317 records with a Stripe subscription ID. Lifecycle fields were missing on 267 records, active on 20, and expired on 170. These counts include legacy data and are not a count of customers or current entitlements. Historic records must be reconciled against Stripe and the existing application's business rules without overwriting manual grants or revoking access merely because a legacy field is missing.

The current access interpreter accepts a subscription ID as evidence of a subscription unless the record has a recognized revoked status or an elapsed end date. New synchronization must explicitly handle incomplete, unpaid and other non-entitled states, out-of-order events, and cancellation at period end, while maintaining legitimate legacy and manual grants. Existing trio-tagged records are read as access, but the current repository has no authoritative implementation for locked-trio membership changes or revocation.

The checkout quote applies a Premium discount when Premium is in the cart; it does not validate existing Premium membership against authoritative server-side payments. It also displays an illustrative processing fee. Neither the quote nor client-provided cart totals can be used as payment authority.

## Work required before enabling payments

1. Connect the correct Stripe sandbox or test-mode account and configure separate restricted test API credentials and webhook signing secret in server-side secret storage. The available account connection exposed only live mode during this audit. Never put keys in source control or client variables.
2. Inventory test products and prices, map them explicitly to the corresponding live catalog and course IDs, and establish the missing Premium catalog and the intended discount duration and eligibility. Validate all price IDs, currency, amounts, recurring intervals, and active product status server-side.
3. Inspect the existing production payment writer, webhook handling, claim flow, customer-to-user mapping, coaching rooms and locked-trio model. Reconcile with a dry-run report and exception handling before applying additive changes; never match accounts solely on an unverified email or delete manual grants.
4. Implement authenticated Checkout and billing portal sessions, verified raw-body webhooks with durable atomic idempotency, current-state synchronization, refund and dispute handling, and server-enforced entitlements. Coordinate ownership of events with the existing webhook. Do not unlock from a success redirect.
5. Test completed and asynchronous payments, repeated and out-of-order events, subscription renewal, failure and cancellation, full and partial refunds, disputes, discounts, portal access, and trio membership changes against the sandbox and Firebase emulator before production deployment.
6. Verify Dashboard webhook, customer portal, payment methods, tax settings and registrations, and restricted key permissions. Stripe Tax requires appropriate registrations and configuration; do not assume tax is collected merely because a setting is enabled.

Until these steps are completed, the integration is not production-ready and the disabled checkout should remain disabled.
