import path from 'node:path';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5173', trace: 'retain-on-failure' },
  webServer: {
    command: 'pnpm dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 120_000,
    env: { LIFE_APP_DATA_DIR: path.resolve('.test-data', 'e2e') },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
