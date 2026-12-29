import { test, expect } from '@playwright/test';
import { postCards } from '../support/selectors';

// The avatar holds the initial letter and the picture in one circle, stacked.
// Only the browser can say whether they are stacked or laid out in sequence,
// so the box each occupies is what this measures, not the rule that places it.

test('the picture fills the circle it is drawn in', async ({ page }) => {
  await page.goto('/2026-05-01');

  const avatar = postCards(page).first().locator('.rdp-bsky-post__avatar');
  await expect(avatar).toBeVisible();

  const circle = await avatar.boundingBox();
  const face = await avatar.locator('img').boundingBox();
  expect(circle, 'the avatar has no box').not.toBeNull();
  expect(face, 'the avatar holds no picture').not.toBeNull();

  // Same box, within a pixel: anything else means it was placed after the
  // letter rather than over it.
  expect(Math.abs((face?.y ?? 0) - (circle?.y ?? 0))).toBeLessThanOrEqual(1);
  expect(Math.abs((face?.height ?? 0) - (circle?.height ?? 0))).toBeLessThanOrEqual(1);
  expect(face?.height ?? 0).toBeGreaterThan(24);
});
