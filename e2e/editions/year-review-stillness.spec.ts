import { expect, test } from '@playwright/test';

const MAPS = ['/fr-FR/revue-de-l-annee-2026/carte', '/en-US/year-in-review-2026/map'];
const TABLES = ['/fr-FR/revue-de-l-annee-2026/sujets', '/en-US/year-in-review-2026/topics'];

// What a reader sees move: on arrival, when the fonts land, and after a press
// on the map, when the publications do.
test.describe('the year review stands still', () => {
  test.use({ serviceWorkers: 'block' });

  for (const size of [
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    for (const map of MAPS) {
      test(`when its fonts land on ${map}, at ${size.width} points`, async ({ page }) => {
        await page.setViewportSize(size);
        let land = (): void => undefined;
        const landed = new Promise<void>((done) => {
          land = done;
        });
        await page.route(/\.woff2/, async (route) => {
          await landed;
          await route.continue();
        });
        await page.goto(map, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('[data-test="target"]').first()).toBeAttached();

        const places = () =>
          page.evaluate(() =>
            ['.rdp-edition-switch', '.rdp-presses__note', '[role="tablist"]', '.rdp-topic-map__plot'].map((what) => {
              const box = document.querySelector(what)?.getBoundingClientRect();
              return `${what} ${Math.round(box?.x ?? -1)} ${Math.round(box?.y ?? -1)}`;
            }),
          );
        const before = await places();
        land();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);

        expect(await places()).toEqual(before);
      });
    }
  }

  for (const size of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    for (const map of MAPS) {
      test(`when a keyword's publications land on ${map}, at ${size.width} points`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.route('**/api/revue-de-l-annee/carte/publications**', async (route) => {
          await new Promise((ready) => setTimeout(ready, 1000));
          await route.continue();
        });
        await page.goto(map);
        await expect(page.locator('[data-test="target"]').first()).toBeAttached();
        await page.waitForTimeout(2500);
        await page.evaluate(() => {
          const panel = document.querySelector('[data-test="reading"]');
          window.scrollBy(0, (panel?.getBoundingClientRect().y ?? 0) - window.innerHeight * 0.45);
        });
        await page.waitForTimeout(300);

        const feet = () =>
          page.evaluate(() => ({
            panel: Math.round(document.querySelector('[data-test="reading"]')?.getBoundingClientRect().y ?? -1),
            list: Math.round(document.querySelector('[data-test="publications"]')?.getBoundingClientRect().y ?? -1),
            share: document.querySelector('.rdp-share')?.getBoundingClientRect().y ?? -1,
            tall: window.innerHeight,
          }));
        const press = (which: number) =>
          page.evaluate((at) => {
            document
              .querySelectorAll('[data-test="target"]')
              [at]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          }, which);

        await press(0);
        await page.waitForTimeout(300);
        const waiting = await feet();
        expect(waiting.share, 'what follows leaves with the press').toBeGreaterThanOrEqual(waiting.tall);
        await expect(page.locator('[data-test="publications"] li').first()).toBeVisible();
        const listed = await feet();
        expect(listed.panel).toBe(waiting.panel);

        await press(1);
        await expect(page.locator('[data-test="publications-loading"]')).toBeAttached();
        expect((await feet()).list, 'the wait is said without moving the list').toBe(listed.list);
      });
    }
  }

  for (const size of [
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    for (const map of MAPS) {
      test(`when the pointer goes from node to node on ${map}, at ${size.width} points`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(map);
        await expect(page.locator('[data-test="target"]').first()).toBeAttached();
        await page.waitForTimeout(2500);
        await page.evaluate(() => {
          const panel = document.querySelector('[data-test="reading"]');
          window.scrollBy(0, (panel?.getBoundingClientRect().y ?? 0) - window.innerHeight * 0.6);
        });
        await page.waitForTimeout(600);

        await page.evaluate(() => {
          const moved: string[] = [];
          Object.assign(window, { moved });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) moved.push(JSON.stringify(entry));
          }).observe({ type: 'layout-shift' });
        });
        const height = () =>
          page.locator('[data-test="reading"]').evaluate((panel) => panel.getBoundingClientRect().height);
        const within = (what: string) =>
          page.locator(what).evaluateAll((drawn) =>
            drawn
              .map((node) => node.getBoundingClientRect())
              .map((box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 }))
              .filter(({ y }) => y > 10 && y < window.innerHeight * 0.55)
              .slice(0, 6),
          );
        const keywords = await within('[data-test="target"]');
        const holders = await within('.rdp-topic-map__holder-mark');
        const nodes = keywords.flatMap((keyword, at) => [keyword, ...holders.slice(at, at + 1)]);
        expect(nodes.length).toBeGreaterThan(2);

        const heights = new Set([await height()]);
        const names = new Set<string>();
        for (const { x, y } of nodes) {
          await page.mouse.move(x, y);
          await page.waitForTimeout(100);
          heights.add(await height());
          names.add(await page.locator('[data-test="reading"]').innerText());
          await page.mouse.move(2, 2);
          await page.waitForTimeout(100);
          heights.add(await height());
        }

        expect(names.size, 'the panel followed the pointer').toBeGreaterThan(2);
        expect([...heights], 'the panel keeps one height').toHaveLength(1);
        expect(await page.evaluate(() => Reflect.get(window, 'moved')), 'nothing moved').toEqual([]);
      });
    }
  }

  for (const size of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    for (const opened of [
      '/fr-FR/revue-de-l-annee-2026/carte/mot-clef/Russie',
      '/fr-FR/revue-de-l-annee-2026/carte/media/liberation.fr',
      '/fr-FR/revue-de-l-annee-2026/carte/actionnaire/xavier-niel',
    ]) {
      for (const from of ['the panel', 'the end of the list']) {
        test(`when ${opened} is reloaded from ${from}, at ${size.width} points`, async ({ page }) => {
          await page.setViewportSize(size);
          await page.addInitScript(() => {
            const moved: number[] = [];
            Object.assign(window, { moved });
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) moved.push(Number(Reflect.get(entry, 'value')));
            }).observe({ type: 'layout-shift', buffered: true });
          });
          await page.goto(opened);
          await expect(page.locator('[data-test="publications"] li').first()).toBeAttached();
          await page.evaluate((to) => {
            const panel = document.querySelector('[data-test="reading"]')?.getBoundingClientRect();
            window.scrollBy(0, to === 'the panel' ? (panel?.top ?? 0) - window.innerHeight * 0.7 : (panel?.bottom ?? 0));
          }, from);
          await page.waitForTimeout(300);

          await page.reload();
          await expect(page.locator('[data-test="publications"] li').first()).toBeAttached();
          await page.waitForTimeout(800);

          const moved: number[] = await page.evaluate(() => Reflect.get(window, 'moved'));
          expect(moved.reduce((sum, one) => sum + one, 0)).toBeLessThan(0.01);
          await expect(page.locator('.rdp-review-frame__foot')).toBeVisible();
        });
      }
    }
  }

  for (const size of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    for (const table of TABLES) {
      test(`when a row's publications land on ${table}, at ${size.width} points`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.route('**/api/revue-de-l-annee/carte/publications**', async (route) => {
          await new Promise((ready) => setTimeout(ready, 1000));
          await route.continue();
        });
        await page.goto(table);
        const open = page.locator('[data-test="subject-row"] [data-test="open-publications"]').nth(3);
        await open.scrollIntoViewIfNeeded();
        await page.waitForTimeout(500);
        await open.click();

        const next = () =>
          page
            .locator('[data-test="publications-cell"]')
            .evaluate((cell) => Math.min(window.innerHeight, Math.round(cell.getBoundingClientRect().bottom)));
        await page.waitForTimeout(300);
        const waiting = await next();
        await expect(page.locator('[data-test="publications"] li').first()).toBeVisible();

        expect(await next(), 'the rows below leave with the press').toBe(waiting);
      });
    }
  }
});
