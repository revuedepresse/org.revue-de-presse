import { expect, test, type Page } from '@playwright/test';

// The review states it fits from 320 points up. These are its own
// breakpoints, each one read just below and just above where it turns, plus
// the widths of the phones and tablets the site is read on.
const WIDTHS = [320, 360, 375, 390, 414, 430, 479, 480, 481, 560, 561, 639, 640, 641, 768, 834, 1024, 1280, 1440];

// What spills past the screen and is not held by something that scrolls on
// its own. A bar of choices wider than the screen is fine when the bar
// itself scrolls: the reader can reach every choice and the page does not
// move sideways under them.
const sideways = async (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const room = window.innerWidth;
    const held = (node: HTMLElement): boolean => {
      let over = node.parentElement;
      while (over && over !== document.body) {
        const how = getComputedStyle(over).overflowX;
        if (how === 'auto' || how === 'scroll' || how === 'hidden') return true;
        over = over.parentElement;
      }
      return false;
    };
    const spilling: string[] = [];
    document.querySelectorAll<HTMLElement>('*').forEach((node) => {
      const box = node.getBoundingClientRect();
      if (box.width > 0 && box.right > room + 1 && !held(node)) {
        const named = typeof node.className === 'string' ? node.className.split(' ')[0] : '';
        spilling.push(`${node.tagName}.${named} x=${Math.round(box.x)} w=${Math.round(box.width)}`);
      }
    });
    return spilling.slice(0, 6);
  });

const scrollsSideways = async (page: Page): Promise<boolean> =>
  page.evaluate(() => document.scrollingElement!.scrollWidth > window.innerWidth + 1);

test.describe('the year review, at every width it claims to fit', () => {
  for (const width of WIDTHS) {
    test(`reads down and never sideways at ${width} points`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
      await expect(page.locator('[data-test="dot"]').first()).toBeVisible();

      // The map, with a keyword open: the reading panel is the widest thing
      // the page holds.
      await page.locator('[data-test="dot"]').first().click();
      await page.waitForTimeout(600);
      expect(await sideways(page), `nothing spills at ${width}`).toEqual([]);
      expect(await scrollsSideways(page), `the page scrolls down at ${width}`).toBe(false);

      // What a panel lists stays inside the panel. A cap on its height with
      // nothing said about the overflow let the list pour out of its box and
      // paint over the footer, which reads as a broken page rather than as a
      // panel that is too short.
      // Both boxes are read in one go, from a settled panel: measured one
      // after the other, the list could land between the two reads and be
      // compared against the panel as it stood before it arrived.
      await page
        .locator('[data-test="publications-tally"]')
        .waitFor({ state: 'attached', timeout: 15_000 })
        .catch(() => undefined);
      const bottoms = await page.evaluate(() => {
        const panel = document.querySelector('[data-test="reading"]');
        const listed = panel?.querySelector('[data-test="publications"]');
        if (!panel || !listed) return null;
        const of = (node: Element) => {
          const box = node.getBoundingClientRect();
          return Math.round(box.y + box.height);
        };
        return { panel: of(panel), listed: of(listed) };
      });
      if (bottoms) {
        expect(
          bottoms.listed,
          `the list stays in its panel at ${width}`,
        ).toBeLessThanOrEqual(bottoms.panel + 1);
      }

      // The table of keywords, which carries the widest row of all.
      await page.getByRole('tab', { name: /mots-clefs/i }).click();
      await expect(page.locator('[data-test="subject-row"]').first()).toBeVisible();
      expect(await sideways(page), `nothing spills in the table at ${width}`).toEqual([]);
      expect(await scrollsSideways(page), `the table scrolls down at ${width}`).toBe(false);

      // The timeline, which lays two presses side by side.
      await page.getByRole('tab', { name: /chronologie/i }).click();
      await page.waitForTimeout(400);
      expect(await sideways(page), `nothing spills in the timeline at ${width}`).toEqual([]);
      expect(await scrollsSideways(page), `the timeline scrolls down at ${width}`).toBe(false);
    });
  }
});
