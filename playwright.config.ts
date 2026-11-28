import { defineConfig, devices } from '@playwright/test';

// End-to-end tests: smoke, functional, guardrail, performance and persona runs.
// Run with `npm run e2e`. Phones are emulated in Chromium (device size, touch, pixel ratio).
const PORT = 4173;

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: `http://localhost:${PORT}/online-table/`,
    trace: 'off',
    actionTimeout: 5_000,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/online-table/`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'iphone-se', use: { ...devices['iPhone SE'], browserName: 'chromium' } },
    { name: 'iphone-13', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
});
