import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const env = { ...process.env };
const root = fileURLToPath(new URL('..', import.meta.url));
for (const line of (await readFile(`${root}/.env.local`, 'utf8')).split(/\r?\n/)) {
  const index = line.indexOf('=');
  if (index > 0 && !line.trimStart().startsWith('#')) env[line.slice(0, index).trim()] = line.slice(index + 1);
}
Object.assign(env, {
  NODE_ENV: 'test',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-path-to-pro-payments',
  FIREBASE_EMULATOR_PROJECT_ID: 'demo-path-to-pro-payments',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:18089',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:19099',
  TRIO_PAYMENT_RECORDS_TRUSTED: 'true',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-key',
  NEXT_PUBLIC_FIREBASE_APP_ID: 'demo-app',
  STRIPE_PAYMENTS_ENABLED: 'true',
  STRIPE_MODE: 'test',
  STRIPE_SECRET_KEY: `sk_test_${'a'.repeat(24)}`,
  STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
  STRIPE_TEST_FIXTURE_PORT: '5299',
  STRIPE_PRICE_MAP: JSON.stringify({ 'beginner:monthly': 'price_monthly', 'beginner:yearly': 'price_yearly', 'fighting:one-time': 'price_fighting' }),
  STRIPE_LEGACY_PRICE_MAP: '{}',
  STRIPE_PAYMENT_FAILURE_GRACE_PERIOD_DAYS: '3',
  STRIPE_MANUAL_REVIEW_ENABLED: 'true',
  STRIPE_CLAIMS_ENABLED: 'true',
  PAYMENTS_ORIGIN: 'http://127.0.0.1:5176',
});
const child = spawn(process.execPath, [`${root}/node_modules/next/dist/bin/next`, 'start', '--hostname', '127.0.0.1', '--port', '5176'], { cwd: root, env, stdio: 'inherit' });
child.on('exit', code => process.exit(code ?? 1));
