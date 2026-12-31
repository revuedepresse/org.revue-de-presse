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
      // Both boxes in one read, from a settled panel: measured one after the
      // other, the list can land between the two reads.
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

// The review reads down a measure of its own rather than across the window:
// two of the chronology's columns and the gap between them, which is the
// 952px the rest of the site caps at.
test.describe('the year review, centred on its own measure', () => {
  const MEASURE = 952;

  for (const width of [1440, 1280, 1100]) {
    test(`stands in the middle of a ${width} point window`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/revue-de-l-annee-2026?onglet=chronologie&liste=fr');
      await expect(page.locator('h1')).toBeVisible();

      const boxes = await page.evaluate(() => {
        // The content box: the gutters are the room either side, not part of
        // the measure.
        const of = (selector: string) => {
          const node = document.querySelector(selector);
          if (!node) return null;
          const box = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          return {
            left: Math.round(box.x + Number.parseFloat(style.paddingLeft)),
            right: Math.round(box.x + box.width - Number.parseFloat(style.paddingRight)),
          };
        };
        return {
          head: of('header.rdp-presses__head'),
          top: of('nav.rdp-review-frame__top'),
          columns: of('.rdp-presses__columns'),
          window: window.innerWidth,
        };
      });

      for (const [what, box] of Object.entries(boxes)) {
        if (what === 'window' || box === null || typeof box === 'number') continue;
        const { left, right } = box as { left: number; right: number };
        expect(right - left, `${what} is no wider than the measure at ${width}`).toBeLessThanOrEqual(
          MEASURE + 1,
        );
        expect(
          Math.abs(left - (boxes.window - right)),
          `${what} has the same room either side at ${width}`,
        ).toBeLessThanOrEqual(1);
      }
    });
  }
});

// A bar of choices reads as one control: ragged cells make the row look
// like several.
test.describe('the choices in a bar are cut to one width', () => {
  // Equal widths need room: the longest label is three times the shortest,
  // so below the breakpoint a bar sizes its choices to their words and
  // scrolls inside itself instead.
  for (const width of [1280, 768]) {
    test(`stand equal at ${width} points`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
      await expect(page.locator('[data-test="dot"]').first()).toBeVisible();

      const bars = await page.evaluate(() =>
        [...document.querySelectorAll('.rdp-choice-bar')].map((bar) => ({
          choices: [...bar.querySelectorAll('.rdp-choice-bar__choice')].map((choice) =>
            Math.round(choice.getBoundingClientRect().width),
          ),
          legend: bar.querySelector('.rdp-choice-bar__legend')?.textContent?.trim() ?? '',
        })),
      );

      expect(bars.length).toBeGreaterThan(2);
      for (const bar of bars) {
        const widest = Math.max(...bar.choices);
        const narrowest = Math.min(...bar.choices);
        expect(widest - narrowest, `${bar.legend} is ragged: ${bar.choices.join(' | ')}`).toBeLessThanOrEqual(1);
      }
    });
  }
});

// Eight ways to share, two rows of them: ragged buttons read as eight
// different kinds of thing rather than one row of choices.
test.describe('the ways to share are cut to one width', () => {
  for (const width of [1280, 768, 390]) {
    test(`stand equal at ${width} points`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/revue-de-l-annee-2026');
      await expect(page.locator('.rdp-share__way').first()).toBeVisible();

      const ways = await page.evaluate(() =>
        [...document.querySelectorAll('.rdp-share__way')].map((way) => {
          const box = way.getBoundingClientRect();
          return {
            name: way.textContent?.trim() ?? '',
            width: Math.round(box.width),
            height: Math.round(box.height),
          };
        }),
      );

      expect(ways.length).toBeGreaterThan(5);
      // One box, both ways: a button of another height reads as another kind
      // of control, the same as one of another width.
      for (const side of ['width', 'height'] as const) {
        const most = Math.max(...ways.map((way) => way[side]));
        const least = Math.min(...ways.map((way) => way[side]));
        expect(
          most - least,
          `the ways are ragged in ${side}: ${ways.map((way) => `${way.name} ${way[side]}`).join(' | ')}`,
        ).toBeLessThanOrEqual(1);
      }

      // Equal, and still inside the page.
      expect(
        await page.evaluate(
          () => document.scrollingElement!.scrollWidth > window.innerWidth + 1,
        ),
        'the page scrolls sideways',
      ).toBe(false);
    });
  }
});

// Three readings, one row: the tabs share the whole width rather than
// huddling at its start, which left the row looking half-filled.
test.describe('the three readings fill the row they sit in', () => {
  for (const width of [1280, 768]) {
    test(`stand equal and leave no room over at ${width} points`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/revue-de-l-annee-2026');
      await expect(page.getByRole('tab').first()).toBeVisible();

      const row = await page.evaluate(() => {
        const list = document.querySelector('.rdp-tabs__list')!;
        const tabs = [...list.querySelectorAll('[role="tab"]')];
        const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
        return {
          inner: Math.round(list.getBoundingClientRect().width),
          gap,
          widths: tabs.map((tab) => Math.round(tab.getBoundingClientRect().width)),
        };
      });

      expect(row.widths).toHaveLength(3);
      expect(
        Math.max(...row.widths) - Math.min(...row.widths),
        `the readings are ragged: ${row.widths.join(' | ')}`,
      ).toBeLessThanOrEqual(1);

      const filled = row.widths.reduce((sum, one) => sum + one, 0) + row.gap * 2;
      expect(Math.abs(filled - row.inner), `the row is not filled: ${filled} of ${row.inner}`).toBeLessThanOrEqual(2);
    });
  }

  test('scrolls inside itself rather than cutting a name at 320 points', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();

    const seen = await page.evaluate(() => {
      const list = document.querySelector('.rdp-tabs__list')!;
      const tabs = [...list.querySelectorAll('[role="tab"]')];
      return {
        page: document.scrollingElement!.scrollWidth > window.innerWidth + 1,
        cut: tabs.some((tab) => tab.scrollWidth > Math.ceil(tab.getBoundingClientRect().width) + 1),
        rows: new Set(tabs.map((tab) => Math.round(tab.getBoundingClientRect().y))).size,
      };
    });

    expect(seen.page, 'the page scrolls sideways').toBe(false);
    expect(seen.cut, 'a reading’s name is cut').toBe(false);
    expect(seen.rows, 'the readings wrapped onto two rows').toBe(1);
  });
});

test.describe('the list picker', () => {
  for (const width of [320, 360, 393, 432, 640, 768, 1280]) {
    test(`fills its bar with one row of choices at ${width} points`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/revue-de-l-annee-2026?onglet=carte');
      const bar = page.locator('.rdp-topic-map__lists').first();
      await expect(bar).toBeVisible();

      const seen = await bar.evaluate((node) => ({
        inner: node.clientHeight,
        tops: [...node.querySelectorAll('label')].map((one) => Math.round(one.getBoundingClientRect().y)),
        heights: [...node.querySelectorAll('label')].map((one) => one.getBoundingClientRect().height),
      }));

      expect(seen.heights).toHaveLength(3);
      expect(new Set(seen.tops).size, `the choices stand on several rows: ${seen.tops.join(' | ')}`).toBe(1);
      expect(
        seen.inner - Math.min(...seen.heights),
        `the bar is ${seen.inner} tall around choices of ${seen.heights.join(' | ')}`,
      ).toBeLessThanOrEqual(1);
    });
  }
});

// The drawing is the one reading with more to show for a wide screen, so it
// is the only one offered the whole of it.
test.describe('the map, given the whole screen', () => {
  test('widens the review when asked, and gives the width back', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();

    const widthOf = async (what: string): Promise<number> =>
      page.evaluate(
        (selector) => Math.round(document.querySelector(selector)!.getBoundingClientRect().width),
        what,
      );

    const read = await widthOf('.rdp-topic-map__plot');
    // The measure is 952, and the drawing is laid inside it.
    expect(read, 'the review is read down its own measure').toBeLessThan(1000);

    await page.locator('[data-test="spread"]').click();
    await page.waitForTimeout(400);

    const wide = await widthOf('.rdp-topic-map__plot');
    expect(wide, 'the drawing did not take the room').toBeGreaterThan(read + 200);
    expect(
      await page.evaluate(() => document.scrollingElement!.scrollWidth > window.innerWidth + 1),
      'the widened page scrolls sideways',
    ).toBe(false);
    expect(await page.locator('[data-test="spread"]').getAttribute('aria-pressed')).toBe('true');

    await page.locator('[data-test="spread"]').click();
    await page.waitForTimeout(400);

    expect(await widthOf('.rdp-topic-map__plot')).toBe(read);
  });

  test('offers no room where there is none to offer', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();

    await expect(page.locator('[data-test="spread"]')).toBeHidden();
  });

  test('hands the room back when the reader leaves the map', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();
    await page.locator('[data-test="spread"]').click();
    await page.waitForTimeout(300);

    await page.getByRole('tab', { name: /mots-clefs/i }).click();
    await page.waitForTimeout(400);

    const table = await page.evaluate(() =>
      Math.round(document.querySelector('.rdp-topic-map__scroller')!.getBoundingClientRect().width),
    );
    expect(table, 'the table is read down the review’s measure').toBeLessThanOrEqual(952);
  });
});
