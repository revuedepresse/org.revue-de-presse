import { expect, test } from '@playwright/test';
import { LONE_PICTURE } from '../../design-system/src/utils/picture-sizes';

// The first picture is the largest thing a phone paints on most pages, and how
// soon it arrives is mostly how much it weighs. The browser chooses the copy,
// so the browser is asked which one.

const WIDTHS = [400, 500, 600, 700, 800, 1000];
const copyOf = (width: number): string => `https://pictures.example/${width}`;

for (const { screen, viewport, density, width } of [
  { screen: 'a phone with 2 pixels to a point', viewport: { width: 390, height: 844 }, density: 2, width: 700 },
  { screen: 'a phone with 2.75', viewport: { width: 393, height: 727 }, density: 2.75, width: 600 },
  { screen: 'a phone with 3', viewport: { width: 390, height: 844 }, density: 3, width: 600 },
  { screen: 'a dense desktop', viewport: { width: 1280, height: 900 }, density: 2, width: 1000 },
]) {
  test.describe(screen, () => {
    test.use({ viewport, deviceScaleFactor: density });

    test(`takes the copy ${width} pixels wide`, async ({ page }) => {
      const srcset = WIDTHS.map((wide) => `${copyOf(wide)} ${wide}w`).join(', ');
      await page.route('https://pictures.example/*', (route) => route.abort());
      await page.setContent(`<meta name="viewport" content="width=device-width"><img alt="" sizes="${LONE_PICTURE}" srcset="${srcset}">`);

      await expect
        .poll(() => page.locator('img').evaluate((img) => (img instanceof HTMLImageElement ? img.currentSrc : '')))
        .toBe(copyOf(width));
    });
  });
}
