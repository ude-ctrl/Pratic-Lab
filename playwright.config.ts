import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4173';
const site = origin + '/Pratic-Lab/';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 30_000,
  use: { baseURL: site, browserName: 'chromium' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-estreito', use: { viewport: { width: 320, height: 640 } } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: site,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
