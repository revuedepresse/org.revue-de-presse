import { test, expect } from '@playwright/test';
import { postCards } from '../support/selectors';

// The whole chain, which each end's own tests do not cover: the upstream
// serves the field, the proxy carries it, the page draws it, and the browser
// fetches the address it was given.

test('a post that carried a picture shows it', async ({ page }) => {
  await page.goto('/2026-05-01');

  const picture = postCards(page).first().locator('img[alt="Une illustration de la publication"]');
  await expect(picture).toBeVisible();

  // Visible is not loaded: a broken address draws a box of its alt text and
  // satisfies every assertion but this one.
  const drawn = await picture.evaluate((img) =>
    img instanceof HTMLImageElement ? img.naturalWidth : 0,
  );
  expect(drawn).toBeGreaterThan(0);
});

test('a post that carried none shows none', async ({ page }) => {
  await page.goto('/2026-05-01');

  const second = postCards(page).nth(1);
  await expect(second).toBeVisible();
  await expect(second.locator('img[alt="Une illustration de la publication"]')).toHaveCount(0);
});
