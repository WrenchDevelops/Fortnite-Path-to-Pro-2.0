# Resend email setup

The app uses the existing Stripe checkout intents, Firebase Auth identities,
Firestore entitlements, and Trio Finder records. Email delivery is server-side
and remains disabled with `RESEND_EMAILS_ENABLED=false` until configuration and
workflow review are complete.

## Environment variables

Set these as server-only secrets in Vercel Production and Preview as appropriate.
Never use a `NEXT_PUBLIC_` prefix for credentials.

- `RESEND_API_KEY`: a Resend API key with email and broadcast permissions.
- `RESEND_EMAILS_ENABLED`: keep `false` until all checks below are complete.
- `RESEND_TEST_MODE`: `true` keeps all delivery simulated; set `false` only when
  intentionally enabling live delivery.
- `RESEND_FROM_EMAIL`: a sender address on the verified domain.
- `RESEND_MASTERCLASS_SEGMENT_ID` and `RESEND_ANNOUNCEMENTS_SEGMENT_ID`: the
  Resend segments used for opted-in Masterclass and website/product updates.
- `RESEND_CONTACT_SYNC_ENABLED`: keep `false` until the two segments are set up.
- `RESEND_WEBHOOK_SECRET`: signing secret for Resend contact webhooks.
- `DECKZEE_EMAIL`: purchase and coaching package notices for Deckzee.
- `WEBSITE_ADMIN_EMAILS`: comma-separated recipients for production deploy alerts.
- `EMAIL_UNSUBSCRIBE_SECRET`: long random signing secret for preference links.
- `EMAIL_RETRY_CRON_SECRET`: long random bearer secret for the retry job.
- `VERCEL_WEBHOOK_SECRET`: secret shown once when creating the Vercel webhook.
- `NEXT_PUBLIC_SITE_URL`: canonical site origin, used to create branded links.
- `EMAIL_LOGO_URL`: public HTTPS logo URL that email clients can fetch.

## Resend and Cloudflare

1. Resend currently has `help.fortnitepathtopro.com`, status
   `partially_verified`. Its DKIM, SPF MX/TXT, and tracking records are verified;
   the `mail.help` CNAME is still pending. Add that exact CNAME in Cloudflare
   (DNS-only), then re-check verification in Resend. The API key does not show a
   root `fortnitepathtopro.com` sender domain, so I created that root domain in
   Resend (status `not_started`) with tracking disabled. Add these records to
   Cloudflare for the root domain (DNS-only):

   | Name | Type | Value | Priority |
   | --- | --- | --- | --- |
   | `resend._domainkey` | TXT | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDnodpSPl9HDXS5i/+IECj5LJEFpOxJUUwD0xJQoSs5OepwiV6IqLgQfbYzyxsL3gNrxmQqWp+q9/x82G6/64BRO7U1aORgcR7+3UB5XWzK6sUTexstxcxrDSJjcyLuU4ATlBGi+SRANPYExisP7xpr/j/dTzJsZ969HR0DKKF0xQIDAQAB` | — |
   | `send` | MX | `feedback-smtp.us-east-1.amazonses.com` | 10 |
   | `send` | TXT | `v=spf1 include:amazonses.com ~all` | — |
   | `rsend` | CNAME | `send.forge.rmta.net` | — |

   The existing help subdomain's pending record is `mail.help` CNAME to
   `send.forge.rmta.net`. Record targets come from this Resend account and may
   change if the domain is recreated; use the live Resend Domains page as source
   of truth before applying them.
2. Copy any further DKIM/SPF/return-path/MX records directly from Resend. DNS
   targets vary per account; do not substitute guessed values.
3. Create separate Resend segments for Masterclass updates and product
   announcements, then configure their IDs. Account settings adds/removes users
   from those segments only after `RESEND_CONTACT_SYNC_ENABLED=true`.
4. Configure a `contact.updated` Resend webhook at `/api/webhooks/resend` and
   save its signing secret as `RESEND_WEBHOOK_SECRET`. Broadcasts use Resend's
   native unsubscribe placeholder; the webhook mirrors those unsubscribes into
   Firebase account preferences.
5. Set `RESEND_FROM_EMAIL` to an address on the verified domain. No logo file is
   currently available in `public/logos`; set `EMAIL_LOGO_URL` to a public,
   approved brand asset when one is provided. Until then, templates use the
   Path to Pro text wordmark.

## Vercel

Create an account webhook for `deployment.ready`, scoped to this project, with
the endpoint `/api/webhooks/vercel`. Save the displayed secret as
`VERCEL_WEBHOOK_SECRET`; the route verifies Vercel's SHA-1 HMAC signature and
emails only successful production deployments. Configure
`WEBSITE_ADMIN_EMAILS` in Vercel.

Schedule `POST /api/cron/email-retries` with the `Authorization: Bearer ...`
header using `EMAIL_RETRY_CRON_SECRET`. The route retries failed deliveries
with persisted attempt counts and exponential backoff. Keep retry traffic
disabled until the Resend sender is verified.

## Implemented workflows and current limits

- Stripe checkout success sends purchase details to the customer and Deckzee;
  Masterclass and Premium entitlements receive their own access/activation mail.
- Subscription invoice paid/failed and subscription deletion events send renewal,
  payment recovery, and cancellation notices.
- Firebase account creation, both Trio Finder invitation paths, and invitation
  acceptance send activity mail.
- Authenticated account preferences are stored in Firestore. The separate
  Resend segments reflect each user's Masterclass and announcement opt-ins.
  Signed unsubscribe links and Resend's own broadcast unsubscribe are supported.
- Admins can create Resend Broadcast drafts for Masterclass releases and major
  website updates. Publishing requires both an explicit request and the send
  flag; production delivery remains disabled by default.
- Coaching booking/package purchase mail needs the booking or coaching checkout
  event to call the shared email service. No such authoritative booking event is
  present in the current app backend, so no booking is inferred or fabricated.

Before enabling live sends, exercise each event with Firebase/Stripe emulators
and `RESEND_EMAILS_ENABLED=false`, inspect `emailDeliveries` for expected
recipients/statuses, verify webhook retries and duplicate event handling, and
confirm no production customer was contacted.
