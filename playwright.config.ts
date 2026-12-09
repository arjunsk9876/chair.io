import { defineConfig } from '@playwright/test'

const port = 5199

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${port}`,
    // Locally, use the installed Google Chrome; CI installs Playwright's Chromium.
    channel: process.env.CI ? undefined : 'chrome',
    headless: true,
  },
  webServer: {
    command: `npx vite --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
