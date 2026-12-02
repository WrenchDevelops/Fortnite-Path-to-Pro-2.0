import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests', testMatch: 'payment-lifecycle-emulator.spec.ts', outputDir: 'test-results-payments-emulator', timeout: 120000, workers: 1 });
