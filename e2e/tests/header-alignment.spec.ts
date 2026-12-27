import { test, expect } from '@playwright/test';
import { postCards } from '../support/selectors';

// The header's trailing controls and the column of publications share one
// width cap, but only the content column insets itself, so the controls used
// to overhang the cards by that step at every width.
//
// The assertion is on the last control's box, not on the group that wraps it:
// the group is held flush by its auto margin and its own right edge does not
// move when the inset is applied, so measuring it would fail against a
// correct fix.

const WIDTHS = [1280, 1024, 768];

for (const width of WIDTHS) {
  test(`header controls end where the publications end, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');

    const card = postCards(page).first();
    await expect(card).toBeVisible();

    const edges = await page.evaluate(() => {
      const group = document.querySelector('.rdp-app__header-action');
      const controls = group ? [...group.children] : [];
      const last = controls[controls.length - 1];
      const post = document.querySelector('[data-testid="post-card"]');
      if (!last || !post) return null;
      return {
        control: last.getBoundingClientRect().right,
        publication: post.getBoundingClientRect().right,
      };
    });

    expect(edges).not.toBeNull();
    // Sub-pixel rounding is tolerable; a whole inset step is the defect.
    expect(Math.abs(edges!.control - edges!.publication)).toBeLessThanOrEqual(1);
  });
}
