import { expect, test } from '@playwright/test';
import { postCards } from '../support/selectors';

// A day of its own is kept at the edge until the next deploy, so a reader may
// open a page rendered some days before. The day it shows is still right; its
// calendar has to be told what today is.

const DAY_MS = 24 * 60 * 60 * 1000;
const ymd = (time: number): string => new Date(time).toISOString().slice(0, 10);

test('a page kept for three days knows what today is', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (/hydration/i.test(message.text())) errors.push(message.text());
  });

  const later = Date.now() + 3 * DAY_MS;
  const asked: string[] = [];
  page.on('request', (request) => {
    const address = new URL(request.url());
    if (address.pathname === '/api/highlights') asked.push(address.searchParams.get('startDate') ?? '');
  });
  await page.clock.install({ time: later });
  await page.goto('/2026-05-01/actualites-du-vendredi-1-mai-2026');

  await expect.poll(() => asked, 'the day in progress is asked about again').toContain(ymd(later));
  await expect(postCards(page).first()).toContainText('curated post');
  expect(errors).toEqual([]);
});
