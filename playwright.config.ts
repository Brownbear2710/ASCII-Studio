import { defineConfig, devices } from '@playwright/test'

// The suite owns 2712 exclusively: it never reuses the developer's dev-server port
// (5173 by default) or any other port, so a run never races a server already listening.
const TEST_PORT = 2712
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // `--bypass-lock` is required: Vite refuses a second dev server for the same project,
    // so the suite must start while the developer's own dev server is already running.
    command: `npx vite --port ${TEST_PORT} --strictPort --bypass-lock`,
    url: BASE_URL,
    // A stale server on this port would silently serve a different app, turning the run
    // into a false green; boot our own every time and fail loudly on a port clash instead.
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      // The mobile spec drives real touch events, which a desktop context does not support.
      testIgnore: /mobile\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 900 },
      },
    },
    {
      name: 'mobile-chromium',
      testMatch: /mobile\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },
  ],
})
