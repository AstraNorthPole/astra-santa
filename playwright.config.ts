import { defineConfig, devices } from '@playwright/test'

const remote = process.env.APP_URL
const tipsPreview = !remote && process.env.TIPS_PREVIEW === '1'
const channel = process.env.PW_CHANNEL ?? (process.platform === 'win32' ? 'chrome' : 'chromium')
const chromium = { channel, browserName: 'chromium' as const }
const desktop = { width: 1440, height: 900 }
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  metadata: { tipsPreview },
  reporter: 'list',
  timeout: remote ? 90_000 : 45_000,
  expect: { timeout: remote ? 12_000 : 6_000 },
  workers: 3,
  fullyParallel: true,
  use: {
    baseURL: remote || 'http://127.0.0.1:4180/',
    reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'Asia/Shanghai',
    trace: 'retain-on-failure', screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...chromium, viewport: desktop } },
    { name: 'mobile', use: { ...devices['Pixel 7'], ...chromium, viewport: { width: 390, height: 844 } } },
    ...(process.env.ALL_BROWSERS ? [
      { name: 'webkit', use: { ...devices['iPhone 14'], browserName: 'webkit' as const } },
      { name: 'firefox', use: { browserName: 'firefox' as const, viewport: desktop } },
    ] : []),
  ],
  webServer: remote ? undefined : {
    command: tipsPreview
      ? 'npm run dev -- --mode tips-preview --port 4180 --strictPort'
      : 'npm run preview -- --port 4180 --strictPort',
    url: 'http://127.0.0.1:4180/',
    reuseExistingServer: false,
  },
})
