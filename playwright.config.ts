import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000';

/** Chromium-only smoke suite; API bisnis diintersep, auth memakai akun seed lokal. */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: { baseURL, trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: 'bash scripts/e2e-menara-server.sh', url: baseURL, reuseExistingServer: !process.env.CI, timeout: 120_000,
    env: { ...process.env, MENARA_READ_ONLY: 'true' },
  },
});
