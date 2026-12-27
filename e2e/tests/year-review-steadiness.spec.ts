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

// Arriving on the review, on a phone and a poor connection: the page may fill
// in, it may not jump about while it does.
test.describe('the year review, as it loads', () => {
  test.use({ serviceWorkers: 'block' });

  // Cumulative Layout Shift over the whole load. Google calls 0.1 good; what
  // the drawing and the timeline hold is far better, and holding it is the
  // point. The table of keywords sizes its columns from its rows on a narrow
  // screen — a heading read as "Arti cle s" when they were fixed — so its
  // columns settle as the rows arrive, and its budget says so rather than
  // pretending otherwise.
  // The map's own budget covers one shift it cannot answer for on its own:
  // the page is some 420 kB of markup, and on a throttled phone the row of
  // controls is laid out from the part that has arrived — the button at the
  // end of it lands around two and a half seconds in and the row takes a
  // second line. Measured at 0.0164, it is a property of the page's weight
  // rather than of the drawing, and shrinking that weight is the fix.
  const SETTLED: Record<string, number> = { carte: 0.02, chronologie: 0.005, sujets: 0.02 };

  for (const tab of ['carte', 'sujets', 'chronologie'] as const) {
    test(`settles into place rather than jumping about: ${tab}`, async ({ page, browser }) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Network.enable');
      // A phone on a poor connection, which is when a reflow shows.
      await session.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 300,
        downloadThroughput: (700 * 1024) / 8,
        uploadThroughput: (300 * 1024) / 8,
      });
      await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });

      await page.addInitScript(() => {
        (window as unknown as { shifted: { value: number; who: string[] }[] }).shifted = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
            sources?: { node?: Node }[];
          })[]) {
            if (entry.hadRecentInput) continue;
            (window as unknown as { shifted: { value: number; who: string[] }[] }).shifted.push({
              value: entry.value,
              who: (entry.sources ?? []).map((source) => {
                const node = source.node as Element | undefined;
                return node?.nodeType === 1
                  ? `${node.tagName}.${String(node.className).split(' ')[0]}`
                  : 'something unnamed';
              }),
            });
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });

      await page.goto(`/revue-de-l-annee-2026?onglet=${tab}&liste=fr`, { waitUntil: 'load' });
      await expect(page.locator('[role="tab"][aria-selected="true"]')).toBeAttached();
      await page.waitForTimeout(6000);

      const shifted = await page.evaluate(
        () => (window as unknown as { shifted: { value: number; who: string[] }[] }).shifted,
      );
      const total = shifted.reduce((sum, one) => sum + one.value, 0);
      const blamed = shifted
        .sort((first, second) => second.value - first.value)
        .slice(0, 3)
        .map((one) => `${one.value.toFixed(4)} moved ${one.who.join(', ') || 'nothing named'}`)
        .join('; ');

      expect(total, `the page shifts ${total.toFixed(4)} as it loads: ${blamed}`).toBeLessThanOrEqual(
        SETTLED[tab],
      );
      expect(browser.browserType().name()).toBe('chromium');
    });
  }
});
