# Local Stripe integration status

**Update:** The separate v2 webhook, verified-email claims, manual-grant access and trio management have since been added locally. See [STRIPE-CUTOVER.md](STRIPE-CUTOVER.md) for current status, remaining gates, and rollback; the earlier notes below are historical.

This is an unfinished, disabled implementation. Do not deploy or enable payments yet. No live Stripe, Firebase, or deployed rules have been changed. The existing production webhook at the same path has different responsibilities; deploying this route over it would interrupt the existing integration.

## Local configuration

Use an isolated Stripe sandbox and Firebase emulator. Set `STRIPE_MODE=test`, a server-only restricted test key and signing secret, `PAYMENTS_ORIGIN`, and `STRIPE_PRICE_MAP` as a JSON object mapping the keys in `src/lib/payments/catalog.ts` to existing sandbox price IDs. Test-mode IDs differ from the live IDs in `STRIPE-AUDIT.md`. The server checks each price and product are active and that amount, USD currency, interval, and quantity model match the published catalog. Premium monthly requires a $10/month price; the existing UI also offers a $96/year option and requires a matching configured price if used. Never commit secret or webhook keys; the publishable key is the only Stripe key intended for `NEXT_PUBLIC_`.

Premium discounts require `STRIPE_PREMIUM_COUPON_ID`: a valid, once-only 10% coupon limited to all configured masterclass products and excluding Premium and coaching. The discount applies to the first invoice only; renewal is at list price. Monthly and yearly subscriptions, and subscription and one-time items, require separate checkouts. Set both payment flags only in an isolated test environment until the unresolved items below are finished.

## Implemented locally

- Authenticated native Checkout Elements and billing APIs. The existing checkout animation remains in place; no customer-facing Stripe-hosted Checkout or Customer Portal redirect remains.
- Signature and mode checks and transactional event markers. Fulfillment validates Checkout ownership and line items, writes separate `stripe-v2` payment records, fetches current subscription state, and handles full one-time refunds. Partial and unmatched refunds, disputes and fraud warnings are queued for review. Paid Checkout and asynchronous success are both gated on Stripe's payment status.
- Server-owned locked trios: invitation acceptance by each account, three-member locking, and on-demand access to members' masterclasses. The server never shares Premium benefits. The APIs are not yet connected to a complete trio-management UI.
- A read-only reconciliation inventory script, `scripts/reconcile-payments-dry-run.mjs`. It does not verify records against Stripe, match customers, or apply changes.

## Required before use

- Complete a Stripe-backed reconciliation of the audited legacy records, with identity verification, duplicate and ambiguous-match review, and preservation of manual grants. Only a read-only inventory is implemented; none of the 457 records has been reconciled or changed by this work.
- Implement and test a server-only claim flow for historical `unclaimed_purchases` before replacing the currently permissive checked-in rule. The legacy claim writer and deployed rules are not in this workspace. Do not deploy the checked-in rules as a replacement for the live rules without merging and testing the existing flows.
- Handle subscription invoice refunds and disputes according to an explicit access policy; the current handler queues unmatched refunds and risk signals rather than revoking subscription access. Handle native subscription changes and recover events that arrive before ownership mappings exist. Implement retry and operational monitoring for queued reviews and failed webhook deliveries.
- Verify the pre-existing production webhook, writers, ownership mappings, and idempotency before any cutover. In particular, existing customers do not automatically have the new `paymentCustomers` mapping and cannot use native billing management until a verified reconciliation establishes it.
- Add an invitation discovery and management UI, notifications, and controls for locked trios; test concurrent membership changes and the deployed payment-write restrictions. The trio API does not send invitations externally.
- Verify the entire lifecycle against a Stripe sandbox and Firebase emulators: card and asynchronous payment, subscription renewals and failed payments, cancellation at period end, full and partial refunds, disputes, duplicate and out-of-order events, coupon eligibility, native payment-method setup, billing-detail updates, invoice detail views, historical claims, and trio membership changes. The local signature/catalog tests use mocks and are not a real Stripe lifecycle test.
- Configure the native Checkout Elements publishable key, webhook endpoint and separate signing secret per endpoint/environment only after testing. Evaluate tax registrations, product tax codes and tax behavior before enabling Stripe Tax. The implementation does not enable automatic tax.
