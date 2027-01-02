import { expect, test } from '@playwright/test';

const READINGS = ['', '/carte', '/sujets'];

test.describe('the keyboard shortcuts of the review', () => {
  for (const reading of READINGS) {
    for (const width of [640, 800, 1100, 1600]) {
      test(`keep their control in view, over nothing, on "${reading || '/'}" at ${width}`, async ({
        page,
        isMobile,
      }) => {
        test.skip(isMobile, 'a touch screen has no keyboard to answer');
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/revue-de-l-annee-2026${reading}`);
        const opener = page.locator('[data-test="shortcuts-open"]');
        await expect(opener).toBeInViewport({ ratio: 1 });
        const before = await opener.boundingBox();

        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await expect(opener).toBeInViewport({ ratio: 1 });
        expect(await opener.boundingBox()).toEqual(before);

        const edge = await page.locator('[role="tabpanel"]:visible').evaluate(
          (panel) => panel.getBoundingClientRect().right,
        );
        expect(before!.x, 'it covers what is read').toBeGreaterThanOrEqual(edge);
      });
    }
  }

  test('open on ? before anything is clicked, with no empty column', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a touch screen has no keyboard to answer');
    await page.goto('/revue-de-l-annee-2026/carte');
    const opener = page.locator('[data-test="shortcuts-open"]');
    await expect(opener).toBeVisible();
    await page.waitForLoadState('networkidle');

    await page.keyboard.press('?');
    const sheet = page.locator('[data-test="shortcuts"]');
    await expect(sheet).toBeVisible();

    const room = await sheet.evaluate((node) => {
      const outer = node.getBoundingClientRect();
      return [...node.querySelectorAll('[data-test="shortcuts-group"]')].map((group) => {
        const box = group.getBoundingClientRect();
        return [box.left - outer.left, outer.right - box.right].map(Math.round);
      });
    });
    expect(room).toHaveLength(2);
    for (const [start, end] of room) {
      expect(start).toBeLessThanOrEqual(20);
      expect(end).toBe(start);
    }

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });

  test('walk the keywords, keeping the one reached in view, and open it', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'a touch screen has no keyboard to answer');
    await page.goto('/revue-de-l-annee-2026/sujets');
    await expect(page.locator('[data-test="subject-row"]').first()).toBeVisible();
    await page.waitForLoadState('networkidle');

    const names = page.locator('[data-test="subject-name"]');
    await page.keyboard.press('j');
    await expect(names.first()).toBeFocused();
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press(step % 2 === 0 ? 'ArrowDown' : 'j');
      await expect(names.nth(step + 1)).toBeFocused();
      await expect(names.nth(step + 1)).toBeInViewport({ ratio: 1 });
    }
    await page.keyboard.press('k');
    await expect(names.nth(11)).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(names.nth(11)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('j');
    await expect(names.nth(12)).toBeFocused();

    await page.keyboard.press('Shift+G');
    await expect(names.last()).toBeFocused();
    await page.keyboard.press('g');
    await page.keyboard.press('g');
    await expect(names.first()).toBeFocused();
    await expect(names.first()).toBeInViewport({ ratio: 1 });
  });

  test('offer nothing to a touch screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'only where there is no keyboard');
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-test="shortcuts-open"]')).toBeHidden();
  });
});
