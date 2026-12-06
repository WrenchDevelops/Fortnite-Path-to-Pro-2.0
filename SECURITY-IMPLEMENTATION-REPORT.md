# Security implementation report

## Completed in this checkout

- Added site-wide CSP and browser security headers in `next.config.ts`: HSTS, MIME sniffing protection, framing controls, referrer policy, and a restrictive permissions policy. CSP allows current Firebase, Stripe, R2, and YouTube integrations.
- Tightened `firestore.rules`: authenticated clients can no longer write `site_settings` or read `systemLogs`. Existing user, purchase, course, transcript, and conversation rules remain in place.
- Added Dependabot schedules for npm and GitHub Actions, plus a GitHub Actions security workflow for npm audit, Semgrep community rules, Gitleaks secret scanning, and CodeQL on public repositories.

## Verification

- `npm run check`: passed.
- `npm run build`: passed.
- `npm test`: 127 passed, 47 failed, 36 skipped across desktop and mobile. Failures are spread across onboarding, checkout, settings, discovery, profile, and design-system UI; the isolated dev server also logged an onboarding render error because a Next Image lacked its required `width`. Emulator-dependent security tests were skipped by configuration. Treat the full suite as failing and investigate those UI/runtime failures before release.
- Header inspection on the local development server confirmed the configured headers are present. This does not confirm Vercel production response headers until deployed.

## Important unresolved security work

- Paid video assets are currently delivered by direct `assets.fortnitepathtopro.com` URLs after an entitlement check. Once disclosed, a public asset URL can be shared and bypass future entitlement checks. This checkout does not enable R2 private access or change those paths because the current production bucket and customer playback behavior cannot be verified here. Implement a Worker or authenticated media route only after testing against a private staging bucket and range/seek playback.
- No Cloudflare, Vercel, Firebase, or Stripe dashboard changes were made. No account credentials or dashboard access were available in this task.
- Turnstile is not active: it needs a site key and secret from Cloudflare and explicit integration with the app's auth and abuse-prone forms. Do not enable blocking until compatibility is tested.
- Distributed API rate limiting is not configured; the repository has no shared low-cost rate-limit store configured. Per-instance memory limits would be bypassable across serverless instances.
- Firestore rule changes in this checkout must be deployed with the Firebase CLI after confirming the selected project. Do not deploy them to production without that project check.
- `npm audit fix` upgraded `websocket-driver` from 0.8.1 to 0.8.3, resolving the one high severity advisory without a major dependency upgrade. Eight moderate `uuid` advisories remain in the `firebase-admin` dependency tree; npm reports that its automatic fix requires a breaking Firebase Admin major upgrade, so that needs a separately tested migration.

## Manual configuration checklist

1. **Cloudflare**: confirm the domain is proxied through Cloudflare without changing Vercel's documented DNS targets; enable DNSSEC at the registrar and Cloudflare; use Full (strict) TLS and Always Use HTTPS; enable free managed WAF rules, custom rules, Browser Integrity Check, Bot Fight Mode only after login/checkout compatibility checks, AI crawler blocking, hotlink protection for paid content only after authenticated media is live, and free rate limiting on abuse-prone routes. Review Security Events and analytics after rollout.
2. **Vercel**: use the existing project firewall controls for custom rules and malicious IP blocks; review firewall events and keep Attack Challenge Mode ready for incidents. Do not buy additional capacity.
3. **Firebase**: deploy the reviewed Firestore rules to the verified project; confirm App Check provider support and monitor before enforcement; require verified email where account flows support it; use custom claims for admin roles and revoke refresh tokens for compromised accounts. Verify legacy users and existing Stripe entitlements after each rollout.
4. **R2**: inventory objects and public domains, migrate paid masters/transcripts/notes to a private bucket or private prefix, add authenticated Worker delivery with short-lived, single-use or session-bound tokens and byte-range support, then remove public routes only after production playback validation. Scope credentials to the required bucket and operations. Keep public artwork and profile assets separate.
5. **Stripe**: confirm both webhook endpoints point to the signed raw-body handler; review endpoint secrets and event delivery. Do not change checkout or entitlement flags without sandbox lifecycle validation.
6. **CI**: enable the workflow on the repository. CodeQL upload runs only on public repositories; private repositories require an existing license that supports code scanning. Semgrep, Gitleaks, Dependabot, and npm audit use free/community functionality; public CI minutes and provider quotas still apply.

No paid security service, trial, add-on, or plan upgrade was activated.
