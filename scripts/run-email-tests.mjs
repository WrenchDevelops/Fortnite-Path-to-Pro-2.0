import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const env = {
  ...process.env,
  NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --conditions=react-server`.trim(),
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:18089',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:19099',
  FIREBASE_EMULATOR_PROJECT_ID: 'demo-path-to-pro-email',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-path-to-pro-email',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-key',
  RESEND_API_KEY: process.env.EMAIL_SEND_PREVIEWS === 'true' ? process.env.RESEND_API_KEY || '' : 're_test_local_only',
  RESEND_EMAILS_ENABLED: process.env.EMAIL_SEND_PREVIEWS === 'true' ? 'true' : 'false',
  RESEND_TEST_MODE: 'true',
  RESEND_CONTACT_SYNC_ENABLED: 'false',
  RESEND_FROM_EMAIL: process.env.EMAIL_SEND_PREVIEWS === 'true' ? process.env.RESEND_FROM_EMAIL || '' : 'Path to Pro <notifications@example.invalid>',
  EMAIL_TEST_RECIPIENT: process.env.EMAIL_SEND_PREVIEWS === 'true' ? process.env.EMAIL_TEST_RECIPIENT || '' : '',
  EMAIL_UNSUBSCRIBE_SECRET: 'local-email-test-secret-not-for-production',
  EMAIL_RETRY_CRON_SECRET: 'local-cron-test-secret-not-for-production',
  VERCEL_WEBHOOK_SECRET: 'local-vercel-test-secret-not-for-production',
  RESEND_WEBHOOK_SECRET: 'whsec_bG9jYWwtcmVzZW5kLXRlc3Qtc2VjcmV0',
  RESEND_MASTERCLASS_SEGMENT_ID: 'segment_masterclass_test',
  RESEND_ANNOUNCEMENTS_SEGMENT_ID: 'segment_announcements_test',
  DECKZEE_EMAIL: 'deckzee@example.invalid',
  WEBSITE_ADMIN_EMAILS: 'admin@example.invalid',
  NEXT_PUBLIC_SITE_URL: 'https://fortnitepathtopro.com',
  STRIPE_PAYMENTS_ENABLED: 'true',
  STRIPE_MODE: 'test',
  STRIPE_SECRET_KEY: `sk_test_${'a'.repeat(24)}`,
  STRIPE_TEST_FIXTURE_PORT: '5299',
  EMAIL_TEST_MANAGED_EMULATOR: 'true',
};
const playwright = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const command = `node ${playwright} test --config=playwright.email.config.ts`;
const child = spawn('firebase', ['emulators:exec', '--only', 'auth,firestore', '--config', 'firebase.payments-emulator.json', '--project', 'demo-path-to-pro-email', command], { env, stdio: 'inherit' });
child.on('exit', code => process.exit(code ?? 1));
