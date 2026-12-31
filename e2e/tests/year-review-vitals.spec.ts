import { test, expect, type Page } from '@playwright/test';

// The three field measures, taken in the browser rather than inferred:
// how soon the page shows what it is about, how still it stands, and how
// long it takes to answer a press. Thresholds are the published "good"
// bands; the review sits far inside them, so a failure here means a real
// regression rather than a noisy machine.
const GOOD = { lcp: 2500, cls: 0.1, inp: 200 };

type Vitals = {
  lcp: number;
  cls: number;
  inp: number;
  shifts: { at: number; value: number; what: string[] }[];
};

declare global {
  interface Window {
    __vitals: Vitals;
  }
}

const watch = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0, inp: 0, shifts: [] };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        hadRecentInput?: boolean;
        value?: number;
        sources?: { node?: Element }[];
      })[]) {
        if (entry.hadRecentInput) continue;
        const value = entry.value ?? 0;
        window.__vitals.cls += value;
        if (value > 0.001) {
          window.__vitals.shifts.push({
            at: Math.round(entry.startTime),
            value: Number(value.toFixed(4)),
            what: (entry.sources ?? [])
              .slice(0, 2)
              .map((source) => `${source.node?.nodeName}.${String(source.node?.className ?? '').split(' ')[0]}`),
          });
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
        if (!entry.interactionId) continue;
        if (entry.duration > window.__vitals.inp) window.__vitals.inp = entry.duration;
      }
      // durationThreshold is in the spec, not yet in the DOM typings.
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit & {
      durationThreshold: number;
    });
  });
};

test.describe('the year review meets the core web vitals', () => {
  for (const [name, size] of [
    ['a desktop window', { width: 1280, height: 900 }],
    ['a phone', { width: 390, height: 844 }],
  ] as const) {
    test(`shows, stands still and answers on ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await watch(page);
      await page.goto('/revue-de-l-annee-2026', { waitUntil: 'load' });
      await expect(page.getByRole('tab').first()).toBeVisible();
      await page.waitForTimeout(2500);

      // Every reading in turn, then a subject opened: the slowest answer a
      // reader meets is the one that counts.
      for (const label of [/carte/i, /mots-clefs/i, /chronologie/i, /carte/i]) {
        await page.getByRole('tab', { name: label }).first().click();
        await page.waitForTimeout(700);
      }
      // Taking the whole screen and giving it back is the heaviest press
      // the review answers: the drawing is laid out again both times.
      const spread = page.locator('[data-test="spread"]');
      if (await spread.isVisible()) {
        await spread.click();
        await page.waitForTimeout(900);
        await spread.click();
        await page.waitForTimeout(900);
      }

      const subject = page.locator('[data-test="dot"]').first();
      await subject.waitFor();
      await subject.click();
      await page.waitForTimeout(1500);

      const seen = await page.evaluate(() => window.__vitals);

      expect(Math.round(seen.lcp), 'the review takes too long to show').toBeLessThanOrEqual(GOOD.lcp);
      expect(
        seen.cls,
        `the review moves under the reader: ${JSON.stringify(seen.shifts.slice(0, 4))}`,
      ).toBeLessThanOrEqual(GOOD.cls);
      expect(Math.round(seen.inp), 'the review is slow to answer a press').toBeLessThanOrEqual(GOOD.inp);
    });
  }
});
