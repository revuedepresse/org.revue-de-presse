import { defineConfig, devices } from '@playwright/test';
import { STUDIO_TOKEN } from './support/studioToken';

// Overridable so the suite can run while a preview server from another
// checkout holds 3001: `reuseExistingServer` would otherwise hand the tests
// that server's build, and they would be reporting on somebody else's code.
const NUXT_PORT = Number(process.env.E2E_NUXT_PORT ?? 3001);
const NUXT_URL = `http://localhost:${NUXT_PORT}`;

// The service worker is off by default, so offline behaviour needs a second
// server with it on. localhost is a secure context, which the worker requires.
const OFFLINE_PORT = Number(process.env.E2E_OFFLINE_PORT ?? 3002);
const OFFLINE_URL = `http://localhost:${OFFLINE_PORT}`;

// The US edition is behind a flag that is off by default, so the suite above
// cannot see it at all: its pages 404 and the edition switch is not drawn.
// Its own server carries the flag, which is the only way anything about that
// edition — the crossing between the two, above all — can be guarded.
const US_PORT = Number(process.env.E2E_US_PORT ?? 3004);
const US_URL = `http://localhost:${US_PORT}`;

// The perf projects measure through a proxy that compresses text, because the
// host in front of the app does and the preview server does not. Measuring the
// preview directly measures a deployment nobody runs.
const PERF_PORT = Number(process.env.E2E_PERF_PORT ?? 3003);
const PERF_URL = `http://127.0.0.1:${PERF_PORT}`;

// Lighthouse needs a Chrome whose DevTools `/json/*` HTTP API is exposed;
// Playwright's fixture browser always runs with `--remote-debugging-pipe`,
// which suppresses that API. So the perf suite launches its own dedicated
// Chrome via chrome-launcher inside a worker-scoped fixture — see
// support/perf/lighthouse.ts.

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'nuxt-desktop-functional',
      testDir: './tests',
      use: { ...devices['Desktop Chrome'], baseURL: NUXT_URL },
    },
    {
      name: 'nuxt-mobile-functional',
      testDir: './tests',
      use: { ...devices['Pixel 5'], baseURL: NUXT_URL },
    },
    {
      name: 'nuxt-editions-functional',
      testDir: './editions',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: US_URL,
        viewport: { width: 1280, height: 900 },
      },
    },
    {
      name: 'nuxt-offline',
      testDir: './offline',
      use: { ...devices['Desktop Chrome'], baseURL: OFFLINE_URL, serviceWorkers: 'allow' },
    },
    {
      name: 'nuxt-desktop-perf',
      testDir: './perf',
      use: { ...devices['Desktop Chrome'], baseURL: PERF_URL },
    },
    {
      name: 'nuxt-mobile-perf',
      testDir: './perf',
      use: { ...devices['Pixel 5'], baseURL: PERF_URL },
    },
    {
      name: 'nuxt-desktop-parity',
      testDir: './parity',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: NUXT_URL,
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: [
    {
      command: `PROXY_PORT=${PERF_PORT} PROXY_TARGET=${NUXT_URL} node support/perf/compressing-proxy.mjs`,
      port: PERF_PORT,
      timeout: 30_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      command: `PORT=${OFFLINE_PORT} HOST=127.0.0.1 pnpm preview --dotenv /dev/null`,
      cwd: '../nuxt',
      port: OFFLINE_PORT,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        NUXT_API_BASE_URL: 'http://localhost:4000',
        NUXT_API_CLIENT_SECRET: 'mock-client-secret',
        NUXT_PUBLIC_ILLUSTRATIONS_BASE_URL: 'http://localhost:4000/pictures',
        NUXT_PUBLIC_OFFLINE_MODE: 'true',
      },
    },
    {
      // The same build, served with the US edition on, so the crossing
      // between the two editions can be walked.
      command: `PORT=${US_PORT} HOST=127.0.0.1 pnpm preview --dotenv /dev/null`,
      cwd: '../nuxt',
      port: US_PORT,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        NUXT_API_BASE_URL: 'http://localhost:4000',
        NUXT_API_CLIENT_SECRET: 'mock-client-secret',
        NUXT_PUBLIC_ILLUSTRATIONS_BASE_URL: 'http://localhost:4000/pictures',
        NUXT_PUBLIC_US_EDITION_ENABLED: 'true',
        NUXT_STUDIO_TOKEN: STUDIO_TOKEN,
      },
    },
    {
      // Repo has no pnpm-workspace.yaml, so each app is its own install.
      // Use cwd to run from the app's directory rather than --filter.
      // Nuxt reads NUXT_API_BASE_URL via useRuntimeConfig, not API_BASE_URL.
      // dotenv: false keeps nuxt/.env from clobbering our mock URL.
      command: `PORT=${NUXT_PORT} HOST=127.0.0.1 pnpm preview --dotenv /dev/null`,
      cwd: '../nuxt',
      port: NUXT_PORT,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      // Without these the preview server's own output is discarded, so a 5xx
      // it reports — the middleware logs why upstream could not be read — is
      // invisible in CI and only the status code reaches the test report.
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        NUXT_API_BASE_URL: 'http://localhost:4000',
        NUXT_API_CLIENT_SECRET: 'mock-client-secret',
        NUXT_PUBLIC_ILLUSTRATIONS_BASE_URL: 'http://localhost:4000/pictures',
      },
    },
  ],
});
