import { defineConfig } from '@playwright/test';

export default defineConfig({ testDir: './tests', testMatch: 'chat-emulator.spec.ts', outputDir: 'test-results-chat-emulator', timeout: 120000, workers: 1, use: { trace: 'retain-on-failure' } });
