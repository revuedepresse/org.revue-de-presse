import { test, expect } from '@playwright/test';

// navigator.onLine answers false for the first read — the script in <head>
// that marks the page before anything else runs — and true from then on.
// That is the page loading during a blip which clears before hydration.
const blipBeforeHydration = async (page: import('@playwright/test').Page) => {
  await page.addInitScript(() => {
    let reads = 0;
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => reads++ !== 0,
    });
  });
};

test('a page that loads during a blip does not keep saying it is offline', async ({ page }) => {
  await blipBeforeHydration(page);
  await page.goto('/', { waitUntil: 'networkidle' });

  await expect
    .poll(() => page.evaluate(() => document.documentElement.hasAttribute('data-offline')))
    .toBe(false);
  await expect(page.locator('.rdp-offline-notice')).toBeHidden();
});

test('a reader who is online is told nothing about their connection', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  expect(
    await page.evaluate(() => document.documentElement.hasAttribute('data-offline')),
  ).toBe(false);
  await expect(page.locator('.rdp-offline-notice')).toBeHidden();
});
