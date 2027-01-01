import { test, expect } from '@playwright/test';

// A page is drawn from the site's day, never from the reader's clock: on 31
// December the two are in different years for part of the world.
const ROUTES = [
  '/',
  '/2026-05-01/actualites-du-vendredi-1-mai-2026',
  '/archives/2025-03',
  '/plan-du-site',
  '/sources',
  '/en-direct',
];

test.use({ timezoneId: 'America/Los_Angeles' });

for (const route of ROUTES) {
  test(`${route} hydrates as it was served, whatever the reader's clock says`, async ({ page }) => {
    const mismatches: string[] = [];
    page.on('console', (message) => {
      if (/hydration/i.test(message.text())) mismatches.push(message.text());
    });

    for (const clock of ['2024-12-31T20:00:00-08:00', '2031-07-01T12:00:00-07:00']) {
      await page.clock.setFixedTime(new Date(clock));
      await page.goto(route, { waitUntil: 'networkidle' });
      expect(mismatches, clock).toEqual([]);
    }
  });
}
