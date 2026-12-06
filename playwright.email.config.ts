import { defineConfig } from '@playwright/test';

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:18089';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:19099';
process.env.FIREBASE_EMULATOR_PROJECT_ID = 'demo-path-to-pro-email';
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-path-to-pro-email';

export default defineConfig({
  testDir: './email-tests',
  testMatch: '**/*.spec.ts',
  outputDir: 'test-results-email',
  timeout: 30000,
  workers: 1,
  reporter: 'list',
  webServer: process.env.EMAIL_TEST_MANAGED_EMULATOR === 'true' ? [] : [{ command: 'npx firebase-tools emulators:start --config firebase.payments-emulator.json --project demo-path-to-pro-email', url: 'http://127.0.0.1:19099', timeout: 120000, reuseExistingServer: false }],
});
