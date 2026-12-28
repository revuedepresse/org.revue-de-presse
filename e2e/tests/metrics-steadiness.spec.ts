import { test, expect } from '@playwright/test';

const DAY = '/2026-05-01/actualites-du-vendredi-1-mai-2026';

// The counts sit at the card's trailing edge, so the width of the figures
// decides where everything to their left lands: a card counted in tens puts
// its marks in one place and a card counted in thousands puts them in
// another, and the column of marks zig-zags down the page. The same width
// decides what a count that grows while it is read does to the row.
const SPELLINGS = ['9', '34', '125', '1,2 k', '12,3 k', '123,4 k'];

test.describe('the counts above the cards stand in one column', () => {
  test('the row is the same width whatever the figures are', async ({ page }) => {
    await page.goto(DAY);
    await expect(page.locator('.rdp-metrics-bar').first()).toBeVisible();

    const seen = await page.evaluate((spellings) => {
      const card = document.querySelector('.rdp-bsky-post-frame')!;
      const bar = card.querySelector('.rdp-metrics-bar')!;
      const counts = [...bar.querySelectorAll('.rdp-metrics-bar__count')];
      const said = counts.map((one) => one.textContent);

      const measured = spellings.map((spelling) => {
        for (const one of counts) one.textContent = spelling;
        const edge = card.getBoundingClientRect().right;
        return {
          spelling,
          width: Math.round(bar.getBoundingClientRect().width),
          repost: Math.round(edge - bar.querySelector('.rdp-metrics-bar__icon--repost')!.getBoundingClientRect().left),
          like: Math.round(edge - bar.querySelector('.rdp-metrics-bar__icon--like')!.getBoundingClientRect().left),
        };
      });

      counts.forEach((one, at) => (one.textContent = said[at]));
      return measured;
    }, SPELLINGS);

    const say = (of: (one: (typeof seen)[number]) => number): string =>
      seen.map((one) => `${one.spelling}: ${of(one)}`).join(' | ');
    const spread = (of: (one: (typeof seen)[number]) => number): number =>
      Math.max(...seen.map(of)) - Math.min(...seen.map(of));

    expect(spread((one) => one.width), `the row changes width: ${say((one) => one.width)}`).toBeLessThanOrEqual(1);
    expect(spread((one) => one.repost), `the repost mark moves: ${say((one) => one.repost)}`).toBeLessThanOrEqual(1);
    expect(spread((one) => one.like), `the like mark moves: ${say((one) => one.like)}`).toBeLessThanOrEqual(1);
  });

  test('every card on the day puts its marks at the same place', async ({ page }) => {
    await page.goto(DAY);
    await expect(page.locator('.rdp-metrics-bar').first()).toBeVisible();

    const seen = await page.evaluate(() =>
      [...document.querySelectorAll('.rdp-bsky-post-frame')]
        .map((card) => {
          const repost = card.querySelector('.rdp-metrics-bar__icon--repost');
          if (!repost) return null;
          return Math.round(card.getBoundingClientRect().right - repost.getBoundingClientRect().left);
        })
        .filter((one): one is number => one !== null),
    );

    expect(seen.length, 'no card carries counts').toBeGreaterThan(2);
    expect(
      Math.max(...seen) - Math.min(...seen),
      `the marks zig-zag down the day: ${seen.join(' | ')}`,
    ).toBeLessThanOrEqual(1);
  });

  test('the figures are set on one width each, so none of this depends on the face', async ({ page }) => {
    await page.goto(DAY);
    const count = page.locator('.rdp-metrics-bar__count').first();
    await expect(count).toBeVisible();

    expect(await count.evaluate((one) => getComputedStyle(one).fontVariantNumeric)).toContain('tabular-nums');
  });
});
