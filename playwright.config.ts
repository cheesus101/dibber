import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 3,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { actionTimeout: 10_000, baseURL: 'http://localhost:4173/dibber/', trace: process.env.CI ? 'on-first-retry' : 'off' },
  webServer: {
    // Served from a subfolder, as GitHub Pages does.
    command: 'npx vite preview --base /dibber/ --port 4173 --strictPort',
    url: 'http://localhost:4173/dibber/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'small-phone', use: { ...devices['iPhone SE'], browserName: 'chromium' }, testMatch: /lesson|layout|map|pictures/ },
    // Safari's engine isn't installed everywhere, so it runs on GitHub.
    ...(process.env.CI ? [{ name: 'iphone', use: { ...devices['iPhone 15'] }, testMatch: /lesson|map|python/ }] : []),
  ],
});
