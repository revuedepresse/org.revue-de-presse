import { expect, test } from '@playwright/test';

// The two editions are two reviews of the same year, and the flag in the
// masthead is the way between them. What a reader is doing when they press it
// — which of the three readings they have open — should survive the crossing,
// and the page they land on should be no slower for having been reached that
// way than for having been typed.

const GOOD = { lcp: 2500, cls: 0.1 };

const watch = (page: import('@playwright/test').Page) =>
  page.addInitScript(() => {
    (window as unknown as { __vitals: { lcp: number; cls: number } }).__vitals = { lcp: 0, cls: 0 };
    const seen = (window as unknown as { __vitals: { lcp: number; cls: number } }).__vitals;

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.lcp = entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!entry.hadRecentInput) seen.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

const vitals = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { __vitals: { lcp: number; cls: number } }).__vitals);

test.describe('crossing between the two editions', () => {
  for (const [reading, named] of [
    ['carte', /map/i],
    ['sujets', /keywords/i],
  ] as const) {
    test(`lands on the same reading, coming from ${reading}`, async ({ page }) => {
      await page.goto(`/fr-FR/revue-de-l-annee-2026/${reading}`);
      await expect(page.getByRole('tab').first()).toBeVisible();

      await page.locator('[data-test="other-edition"]').click();
      await page.waitForURL(/\/en-US\/year-in-review-2026/);

      await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveText(named);
    });
  }

  test('opens the review it opens with when no reading was chosen', async ({ page }) => {
    await page.goto('/fr-FR/revue-de-l-annee-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();

    const href = await page.locator('[data-test="other-edition"]').getAttribute('href');
    expect(href, 'the plain address stays plain').toBe('/en-US/year-in-review-2026');
  });

  test('keeps the week and the keyword, each in the words of the edition', async ({ page }) => {
    const us = '/en-US/year-in-review-2026/topics/week/2026-11-02/keyword/court';
    const french = '/fr-FR/revue-de-l-annee-2026/sujets/semaine/2026-11-02/mot-clef/tribunal';
    for (const [from, to, word] of [[us, french, 'tribunal'], [french, us, 'court']] as const) {
      await page.goto(from);
      const flag = page.locator('[data-test="other-edition"]');
      await expect(flag).toHaveAttribute('href', to);
      await flag.click();
      await page.waitForURL((url) => url.pathname === to);
      await expect(page).toHaveTitle(new RegExp(word));
    }
  });

  test('both years cross, in both directions', async ({ page }) => {
    for (const [from, to] of [
      ['/fr-FR/revue-de-l-annee-2025', '/en-US/year-in-review-2025'],
      ['/en-US/year-in-review-2025', '/fr-FR/revue-de-l-annee-2025'],
      ['/en-US/year-in-review-2026', '/fr-FR/revue-de-l-annee-2026'],
    ]) {
      await page.goto(from);
      await expect(page.locator('[data-test="other-edition"]')).toHaveAttribute('href', to);
    }
  });

  test('the review reached by the flag shows and stands as still as one typed', async ({
    page,
  }) => {
    await watch(page);
    await page.goto('/fr-FR/revue-de-l-annee-2026/carte', { waitUntil: 'load' });
    await expect(page.getByRole('tab').first()).toBeVisible();
    await page.waitForTimeout(2000);

    await page.locator('[data-test="other-edition"]').click();
    await page.waitForURL(/\/en-US\/year-in-review-2026/);
    await page.waitForLoadState('load');
    await page.waitForTimeout(2500);

    const seen = await vitals(page);

    expect(Math.round(seen.lcp), 'the review takes too long to show').toBeLessThanOrEqual(GOOD.lcp);
    expect(
      Number(seen.cls.toFixed(3)),
      'the review moves about while it settles',
    ).toBeLessThanOrEqual(GOOD.cls);
  });
});

// The year is chosen inside a review, not between editions: pressing 2025 on
// the US review asks for the US review of 2025. It was sending the reader to
// the French one, because the address it pushed was written out in French.
test.describe('choosing a year inside an edition', () => {
  for (const [edition, from, to] of [
    ['the US', '/en-US/year-in-review-2026', '/en-US/year-in-review-2025'],
    ['the French', '/fr-FR/revue-de-l-annee-2026', '/fr-FR/revue-de-l-annee-2025'],
  ] as const) {
    test(`stays in ${edition} edition`, async ({ page }) => {
      await page.goto(from);
      await expect(page.getByRole('tab').first()).toBeVisible();

      await page.getByRole('radio', { name: '2025' }).first().click({ force: true });
      await page.waitForTimeout(1200);

      expect(new URL(page.url()).pathname).toBe(to);
    });
  }

  test('keeps the reading when the year changes', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026/map');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.getByRole('radio', { name: '2025' }).first().click({ force: true });
    await page.waitForTimeout(1200);

    const now = new URL(page.url());
    expect(now.pathname).toBe('/en-US/year-in-review-2025/map');
  });
});

// The flag is how a reader crosses editions, so where it lands is the
// address they keep and send. Every edition is prefixed and the prefixless
// spelling only redirects, so the flag must name the prefixed one: a
// deployed build sent /en-US/live to /en-direct and /en-US to /.
test.describe('the flag lands on the address a reader can keep', () => {
  const crossings: [from: string, landing: string][] = [
    ['/en-US/live', '/fr-FR/en-direct'],
    ['/fr-FR/en-direct', '/en-US/live'],
    ['/en-US', '/fr-FR'],
    ['/fr-FR', '/en-US'],
  ];

  for (const [from, landing] of crossings) {
    test(`names ${landing} from ${from}, and goes there`, async ({ page }) => {
      await page.goto(from);
      const flag = page.locator('.rdp-edition-switch').first();
      await expect(flag).toBeVisible();

      expect(await flag.getAttribute('href'), 'the address the flag names').toBe(landing);

      await flag.click();
      await page.waitForURL((url) => url.pathname === landing, { timeout: 15_000 });
      expect(new URL(page.url()).pathname, 'where the flag went').toBe(landing);
    });
  }
});
