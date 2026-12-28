import { expect, test } from '@playwright/test';

// A week of the timeline was a place a reader could reach and never name.
// The position lived inside the component, so a link opened on the first
// week whatever the sender was reading, and Back left the review entirely.

const heading = (page: import('@playwright/test').Page) =>
  page.locator('.rdp-presses__week-label').first();

test.describe('walking and sending the timeline', () => {
  test('names the week in the address when the reader moves', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.locator('[data-test="next"]').first().click();
    await page.waitForTimeout(400);

    const named = new URL(page.url()).searchParams.get('semaine');
    expect(named, 'the week a reader walked to is in the address').toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('opens on the week a link names', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026?semaine=2026-08-17');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await page.waitForTimeout(400);

    await expect(heading(page)).toContainText('August 17, 2026');
  });

  test('the same week reads in French under the other edition', async ({ page }) => {
    await page.goto('/fr-FR/revue-de-l-annee-2026?semaine=2026-08-17');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await page.waitForTimeout(400);

    await expect(heading(page)).toContainText('17 août 2026');
  });

  test('Back walks the weeks rather than leaving the review', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026?semaine=2026-08-17');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.locator('[data-test="next"]').first().click();
    await page.waitForTimeout(500);
    const walked = new URL(page.url()).searchParams.get('semaine');
    expect(walked).not.toBe('2026-08-17');

    await page.goBack();
    await page.waitForTimeout(500);

    expect(new URL(page.url()).searchParams.get('semaine')).toBe('2026-08-17');
    await expect(heading(page)).toContainText('August 17, 2026');
  });

  test('a month is named as a month, and opens as one', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.getByRole('radio', { name: /month/i }).first().click({ force: true });
    await page.waitForTimeout(500);

    expect(new URL(page.url()).searchParams.get('semaine')).toMatch(/^\d{4}-\d{2}$/);
  });

  test('an address naming no week it knows opens the review rather than nothing', async ({
    page,
  }) => {
    await page.goto('/en-US/year-in-review-2026?semaine=pas-une-date');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await expect(heading(page)).toBeVisible();
  });
});
