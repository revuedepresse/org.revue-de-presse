import { expect, test } from '@playwright/test';

// A reader presses a keyword while reading the list of the one before it.
// The answer takes a moment; what must not happen in that moment is the page
// collapsing under them and springing back when the list lands.
test.describe('the year review, pressing one keyword after another', () => {
  // A worker answering from its own cache would hide the wait this is about.
  test.use({ serviceWorkers: 'block' });

  test('holds its ground while the next list is on its way', async ({ page }) => {
    await page.route('**/api/revue-de-l-annee/carte/publications**', async (route) => {
      await new Promise((ready) => setTimeout(ready, 1200));
      await route.continue();
    });

    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

    // The nodes drift while the arrangement settles: press the node itself.
    const press = async (which: number): Promise<void> =>
      page.evaluate((at) => {
        document
          .querySelectorAll('[data-test="target"]')
          [at]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, which);

    await press(0);
    await expect(page.locator('[data-test="publications"] li').first()).toBeAttached({
      timeout: 10_000,
    });

    // Read it where a reader reads it, and watch both the panel and the
    // shifting of the page from there.
    await page.evaluate(() => document.querySelector('[data-test="reading"]')!.scrollIntoView());
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      const panel = document.querySelector('[data-test="reading"]')!;
      (window as unknown as { seen: number[] }).seen = [];
      (window as unknown as { shifting: number }).shifting = 0;
      setInterval(
        () =>
          (window as unknown as { seen: number[] }).seen.push(
            Math.round(panel.getBoundingClientRect().height),
          ),
        50,
      );
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (!entry.hadRecentInput)
            (window as unknown as { shifting: number }).shifting += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: false });
    });

    const before = await page
      .locator('[data-test="reading"]')
      .evaluate((node) => Math.round(node.getBoundingClientRect().height));

    await press(1);
    await page.waitForTimeout(2500);

    const { seen, shifting } = await page.evaluate(() => ({
      seen: (window as unknown as { seen: number[] }).seen,
      shifting: (window as unknown as { shifting: number }).shifting,
    }));

    // It may grow when the list lands; it may not fall away under the reader
    // while they wait.
    const lowest = Math.min(...seen);
    expect(
      lowest,
      `the panel fell from ${before} to ${lowest} while the list was on its way`,
    ).toBeGreaterThanOrEqual(Math.round(before * 0.8));

    // The same figure Google calls Cumulative Layout Shift, over the press.
    expect(shifting, 'the press shifts the page').toBeLessThanOrEqual(0.1);
  });
});
