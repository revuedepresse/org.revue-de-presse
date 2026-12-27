import { test, expect } from '@playwright/test';
import {
  collectWebVitals,
  measureN,
  medianWebVitals,
  assertWebVitals,
} from '../support/perf/web-vitals';
import { BUDGETS, RUNS_PER_MEASUREMENT } from '../support/perf/budgets';
import { PAGES } from '../fixtures/pages';
import type { Page } from '@playwright/test';

// What a reader does on a route, where doing it is the point of the route.
// The year review is three readings behind tabs and a drawing that answers
// the pointer: measuring it idle would measure nothing it is made of.
const WORKING: Record<string, (page: Page) => Promise<void>> = {
  'year-review': async (page) => {
    await page.getByRole('tab', { name: /Carte/ }).click();
    await page.waitForTimeout(400);

    // Pressing a keyword is what the drawing is for, and it is where the
    // page changes most: the panel below it empties, waits for an answer
    // and fills with a list. Measured here, a press that makes the page
    // jump is a figure rather than an impression.
    // The nodes drift while the arrangement settles, so the press is sent to
    // the node itself rather than to a point on the screen it may have left.
    const press = async (which: number): Promise<void> => {
      await page.evaluate((at) => {
        const node = document.querySelectorAll('[data-test="target"]')[at];
        node?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, which);
      // A press that listed nothing measured nothing: the wait is for the
      // list, not for a stretch of time.
      await page
        .locator('[data-test="publications"] li')
        .first()
        .waitFor({ state: 'attached', timeout: 10_000 });
      await page.waitForTimeout(600);
    };
    await press(0);
    await press(1);

    await page.getByRole('tab', { name: /Mots-clefs/ }).click();
    await page.waitForTimeout(400);
    await page.getByRole('tab', { name: /Chronologie/ }).click();
  },
};

for (const route of PAGES) {
  test(`web-vitals: ${route.id}`, async ({ page }, testInfo) => {
    const reports = await measureN(RUNS_PER_MEASUREMENT, () =>
      collectWebVitals(page, route.path, WORKING[route.id]),
    );
    const median = medianWebVitals(reports);
    await testInfo.attach('web-vitals.json', {
      body: JSON.stringify({ median, runs: reports }, null, 2),
      contentType: 'application/json',
    });
    // eslint-disable-next-line no-console
    console.log(`[web-vitals] ${testInfo.project.name} ${route.id}`, median);
    assertWebVitals(median, BUDGETS.webVitals, {
      project: testInfo.project.name,
      route: route.id,
    });
    // Where the route was worked, the latency of working it is the figure
    // that matters, and a run that reports none measured nothing.
    if (WORKING[route.id]) {
      expect(median.INP, `${route.id}: the interactions reported no latency`).toBeDefined();
    }
  });
}
