import { defineConfig } from '@playwright/test';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:18089';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:19099';
process.env.PAYMENT_TEST_BASE_URL = 'http://127.0.0.1:5176';
export default defineConfig({
  testDir: './tests',
  testMatch: 'payment-lifecycle-emulator.spec.ts',
  outputDir: 'test-results-payments-emulator',
  timeout: 120000,
  workers: 1,
  webServer: [
    { command: 'npx firebase-tools emulators:start --config firebase.payments-emulator.json --project demo-path-to-pro-payments', url: 'http://127.0.0.1:18089', timeout: 120000, reuseExistingServer: false },
    { command: 'node scripts/start-payment-test-server.mjs', url: 'http://127.0.0.1:5176', timeout: 120000, reuseExistingServer: false },
  ],
});
