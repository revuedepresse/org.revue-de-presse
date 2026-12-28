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

// The page may fill in; it may not jump about while it does.
test.describe('the year review, as it loads', () => {
  test.use({ serviceWorkers: 'block' });

  // Cumulative Layout Shift over the whole load. Google calls 0.1 good; what
  // the drawing and the timeline hold is far better, and holding it is the
  // point. The table of keywords sizes its columns from its rows on a narrow
  // screen — a heading read as "Arti cle s" when they were fixed — so its
  // columns settle as the rows arrive, and its budget says so rather than
  // pretending otherwise.
  // carte carries one shift of the page's own weight rather than the
  // drawing's: the controls row is laid out from the markup that has arrived
  // and takes a second line when the rest lands. Measured at 0.0164.
  // What each reading is allowed to move as it loads, on a 700 kbps link
  // with the processor slowed fourfold. The band for "good" is 0.1; these
  // are far inside it, and chronologie's is the tightest because its cards
  // are plain text and have no excuse to move at all.
  const SETTLED: Record<string, number> = { carte: 0.02, chronologie: 0.006, sujets: 0.02 };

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

      // Read through the proxy that compresses, for the reason the perf
      // projects give: the host in front of the app compresses and the
      // preview server does not, and this page is half a megabyte of markup
      // uncompressed. Read raw it streams for ten seconds on the line
      // emulated here, and what the figure then measures is the page being
      // painted in instalments — a deployment nobody runs. Compressed it is
      // the document a reader is actually sent.
      const through = process.env.E2E_PERF_PORT ?? '3003';
      await page.goto(
        `http://127.0.0.1:${through}/revue-de-l-annee-2026?onglet=${tab}&liste=fr`,
        { waitUntil: 'load' },
      );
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

// A filter answers in about fifty milliseconds. What a reader must not see in
// that time is the table shoved down the page and pulled back by a strip that
// says it is being redrawn.
test.describe('the year review, filtering the table of keywords', () => {
  test.use({ serviceWorkers: 'block' });

  test('does not move the table while it answers', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=sujets&liste=fr');
    await expect(page.locator('[data-test="subject-row"]').first()).toBeAttached();
    await page.waitForTimeout(2000);

    await page.evaluate(() => {
      const watched = window as unknown as { tops: number[]; strip: number };
      watched.tops = [];
      watched.strip = 0;
      setInterval(() => {
        const panel = document.querySelector('.rdp-tabs__panel:not([hidden])');
        const table = panel?.querySelector('.rdp-topic-map__table');
        if (table) watched.tops.push(Math.round(table.getBoundingClientRect().top + window.scrollY));
        if (panel?.querySelector('[data-test="table-loading"]')) watched.strip += 1;
      }, 40);
    });

    const named = () =>
      page
        .locator('.rdp-tabs__panel:not([hidden]) [data-test="subject-name"]')
        .first()
        .innerText();
    const before = await named();

    await page
      .locator(
        '.rdp-tabs__panel:not([hidden]) .rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("Coop-médias"))',
      )
      .first()
      .click();

    await expect
      .poll(named, { timeout: 10_000 })
      .not.toBe(before);
    await page.waitForTimeout(600);

    const { tops, strip } = await page.evaluate(() => {
      const watched = window as unknown as { tops: number[]; strip: number };
      return { tops: watched.tops, strip: watched.strip };
    });

    const highest = Math.max(...tops);
    const lowest = Math.min(...tops);
    expect(
      highest - lowest,
      `the table moved ${highest - lowest}px while the filter answered`,
    ).toBeLessThanOrEqual(1);

    // An answer this quick is not worth a word: the strip is for a wait a
    // reader would otherwise think had failed.
    expect(strip, 'the strip showed for an answer too quick to read it').toBe(0);
  });
});

// Pressing one node after another replaces the cards below. The replacement
// must be a single step: a fade with nothing fading out under it leaves the
// panel blank for its length, which is the blink this guards against.
test.describe('the year review, reading one node after another', () => {
  test.use({ serviceWorkers: 'block' });

  test('changes the cards in one step, with no blank in between', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

    const press = async (which: number): Promise<void> =>
      page.evaluate((at) => {
        document
          .querySelectorAll('[data-test="target"]')
          [at]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, which);

    await press(0);
    const cards = page.locator('[data-test="publications"] li');
    await expect(cards.first()).toBeAttached({ timeout: 10_000 });
    await page.waitForTimeout(600);

    // A mark on the element itself: a list that comes back as a new element
    // leaves the mark behind, and the fade starts over with it.
    const held = await cards.count();
    await page.evaluate(() => {
      const list = document.querySelector('[data-test="publications"]') as HTMLElement;
      list.dataset.watched = 'held';
      const watched = window as unknown as { faintest: number };
      watched.faintest = 1;
      setInterval(() => {
        const now = document.querySelector('[data-test="publications"]');
        if (!now) return;
        watched.faintest = Math.min(watched.faintest, Number(getComputedStyle(now).opacity));
      }, 25);
    });

    await press(4);
    await expect.poll(() => cards.count(), { timeout: 10_000 }).not.toBe(held);
    await page.waitForTimeout(600);

    const { marked, faintest } = await page.evaluate(() => ({
      marked:
        (document.querySelector('[data-test="publications"]') as HTMLElement | null)?.dataset
          .watched ?? 'gone',
      faintest: (window as unknown as { faintest: number }).faintest,
    }));

    expect(marked, 'the list came back as another element, so the fade ran again').toBe('held');
    expect(faintest, `the list faded to ${faintest} with nothing under it`).toBeGreaterThan(0.99);
  });
});

// The panel holds the height it had while the next list is fetched. What it
// must not do is hold it by stretching what it holds: the panel is a grid, and
// a grid given more room than its rows need hands the room to the rows.
test.describe('the year review, while the next list is on its way', () => {
  test.use({ serviceWorkers: 'block' });

  test('moves nothing inside the panel while it holds its height', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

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
    // Read it where a reader reads it: the panel's own top at the top.
    await page.evaluate(() => document.querySelector('[data-test="reading"]')!.scrollIntoView());
    await page.waitForTimeout(600);

    // Every frame, not every fiftieth of a second: the shift this is about
    // lasted two frames and a sampler missed it between them.
    await page.evaluate(() => {
      const watched = window as unknown as { seen: Record<string, number> };
      watched.seen = {};
      const tick = (): void => {
        const name = document.querySelector('.rdp-topic-map__reading-name');
        const list = document.querySelector('[data-test="publications"]');
        if (name && list) {
          const where = `name ${Math.round(
            name.getBoundingClientRect().height,
          )}px, list at ${Math.round(list.getBoundingClientRect().top)}`;
          watched.seen[where] = (watched.seen[where] ?? 0) + 1;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await press(4);
    await page.waitForTimeout(1600);

    const seen = await page.evaluate(
      () => (window as unknown as { seen: Record<string, number> }).seen,
    );
    const places = Object.keys(seen);

    expect(
      places.length,
      `the panel laid its heading and its list out ${places.length} ways: ${places
        .map((place) => `${place} (${seen[place]} frames)`)
        .join('; ')}`,
    ).toBe(1);
  });
});
