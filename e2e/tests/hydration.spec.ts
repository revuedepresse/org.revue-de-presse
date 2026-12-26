import { test, expect } from '@playwright/test';

// A page that throws while its scripts run keeps the server's markup and
// nothing else: no list switching, no calendar, no live view, and no handler
// to correct what the pre-hydration script said about the connection.
const ROUTES = ['/', '/en-direct', '/sources'] as const;

for (const route of ROUTES) {
  test(`${route} runs its scripts and comes alive`, async ({ page }) => {
    const thrown: string[] = [];
    page.on('pageerror', (error) => thrown.push(String(error)));

    await page.goto(route, { waitUntil: 'networkidle' });

    expect(thrown).toEqual([]);
    await expect
      .poll(() => page.evaluate(() => (document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__ !== undefined))
      .toBe(true);
  });
}
