import { test, expect } from '@playwright/test';
import { appShell, hydrated } from '../support/selectors';

// A keyboard trap is the clearest *point bloquant* there is: one is enough to
// make a service `non conforme` whatever its score, because someone who tabs
// into it cannot tab out. Nothing static can rule one out — it only shows when
// you actually walk the tab order — so this walks every route's order to the
// end and checks it comes back round.

const ROUTES = [
  '/',
  '/sources',
  '/accessibilite',
  '/plan-du-site',
  '/mentions-legales',
  '/conditions-utilisation',
  '/nous-contacter',
  '/nous-soutenir',
  '/lettre-quotidienne',
  '/contenu-introuvable',
  '/revue-de-l-annee-2026',
  '/revue-de-l-annee-2025',
  '/en-direct',
  '/2026-05-01/actualites-du-vendredi-1-mai-2026',
] as const;

// Enough to pass the longest page's order (the day page's calendar alone is
// ~40 day links) and come back to the start.
const MAX_STOPS = 400;

type Stop = { key: string; visible: boolean };

async function walk(page: import('@playwright/test').Page): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let i = 0; i < MAX_STOPS; i += 1) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const outlined = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      const otherwiseMarked =
        style.boxShadow !== 'none' ||
        style.textDecorationLine !== 'none' ||
        style.backgroundImage !== 'none';
      return {
        // Identity good enough to spot a repeat: tag, classes and the href or
        // label that distinguishes one day link from the next.
        key: [
          el.tagName.toLowerCase(),
          el.className?.toString?.() ?? '',
          el.getAttribute('href') ?? '',
          (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40),
        ].join('|'),
        visible: outlined || otherwiseMarked,
      };
    });
    if (stop === null) break; // focus left the document: the order wrapped
    stops.push(stop);
  }
  return stops;
}

for (const route of ROUTES) {
  test(`the tab order runs to the end and escapes: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(appShell(page)).toBeVisible();
    await hydrated(page);
    await page.waitForLoadState('networkidle');

    const stops = await walk(page);

    expect(
      stops.length,
      `tab order on ${route} never left the document in ${MAX_STOPS} stops — ` +
        `last seen: ${stops.at(-1)?.key}`,
    ).toBeLessThan(MAX_STOPS);
    expect(stops.length, `nothing was focusable on ${route}`).toBeGreaterThan(0);
  });

  test(`every stop in the tab order is visible: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(appShell(page)).toBeVisible();
    await hydrated(page);
    await page.waitForLoadState('networkidle');

    const bare = (await walk(page)).filter((stop) => !stop.visible).map((stop) => stop.key);

    expect(
      [...new Set(bare)],
      `focusable with nothing to see them by on ${route}:\n  ${[...new Set(bare)].join('\n  ')}`,
    ).toEqual([]);
  });
}

// WCAG 2.2 asks that a component taking focus not be entirely hidden by
// content the page itself put there. The mobile layout fixes a 67px dock to
// the bottom of the viewport, which is the shape that fails this: a browser
// scrolls a focused element into view without accounting for an overlay, so
// the last element above the fold can land underneath it.
test('focus is never hidden behind the mobile dock', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('nuxt-mobile'), 'the dock is mobile-only');

  await page.goto('/2026-05-01/actualites-du-vendredi-1-mai-2026');
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);
  await page.waitForLoadState('networkidle');

  const obscured: string[] = [];

  for (let i = 0; i < 120; i += 1) {
    await page.keyboard.press('Tab');
    const hidden = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;

      const dock = document.querySelector('.rdp-app__mobile-dock');
      if (!dock) return undefined;

      const focused = el.getBoundingClientRect();
      const cover = dock.getBoundingClientRect();
      if (focused.width === 0 && focused.height === 0) return undefined;

      // Entirely hidden: every edge of the focused box falls inside the dock's.
      const entirely =
        focused.top >= cover.top &&
        focused.bottom <= cover.bottom &&
        focused.left >= cover.left &&
        focused.right <= cover.right;
      if (!entirely) return undefined;
      // The dock's own controls are inside it and are not obscured by it.
      if (dock.contains(el)) return undefined;

      return `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 70);
    });

    if (hidden === null) break;
    if (hidden !== undefined) obscured.push(hidden);
  }

  expect([...new Set(obscured)], 'focused but hidden behind the dock').toEqual([]);
});
