import { test, expect } from '@playwright/test';
import { BUDGETS, RUNS_PER_MEASUREMENT } from '../support/perf/budgets';
import type { Page } from '@playwright/test';

type Shift = { value: number; who: string[] };

// A phone on a poor connection, which is when a reflow shows.
const throttle = async (page: Page): Promise<void> => {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 300,
    downloadThroughput: (700 * 1024) / 8,
    uploadThroughput: (300 * 1024) / 8,
  });
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
};

const watchShifts = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    (window as unknown as { shifted: Shift[] }).shifted = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources?: { node?: Node }[];
      })[]) {
        if (entry.hadRecentInput) continue;
        (window as unknown as { shifted: Shift[] }).shifted.push({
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
};

const settlingOf = async (page: Page, tab: string): Promise<{ total: number; blamed: string }> => {
  await throttle(page);
  await watchShifts(page);

  await page.goto(`/revue-de-l-annee-2026?onglet=${tab}&liste=fr`, { waitUntil: 'load' });
  await expect(page.locator('[role="tab"][aria-selected="true"]')).toBeAttached();
  await page.waitForTimeout(6000);

  const shifted = await page.evaluate(
    () => (window as unknown as { shifted: Shift[] }).shifted,
  );
  return {
    total: shifted.reduce((sum, one) => sum + one.value, 0),
    blamed: shifted
      .sort((first, second) => second.value - first.value)
      .slice(0, 3)
      .map((one) => `${one.value.toFixed(4)} moved ${one.who.join(', ') || 'nothing named'}`)
      .join('; '),
  };
};

const median = (values: number[]): number =>
  [...values].sort((first, second) => first - second)[Math.floor(values.length / 2)] ?? 0;

for (const tab of ['carte', 'sujets', 'chronologie'] as const) {
  test(`settling: the year review, reading ${tab}`, async ({ page, browser }, testInfo) => {
    const runs: { total: number; blamed: string }[] = [];
    for (let run = 0; run < RUNS_PER_MEASUREMENT; run += 1) {
      runs.push(await settlingOf(page, tab));
    }

    const figure = median(runs.map((one) => one.total));
    await testInfo.attach('settling.json', {
      body: JSON.stringify({ median: figure, runs }, null, 2),
      contentType: 'application/json',
    });
    // eslint-disable-next-line no-console
    console.log(
      `[settling] ${testInfo.project.name} ${tab} ${figure.toFixed(4)} of ${runs
        .map((one) => one.total.toFixed(4))
        .join(', ')}`,
    );

    expect(
      figure,
      `reading ${tab} shifts ${figure.toFixed(4)} as it loads: ${runs[0]?.blamed ?? ''}`,
    ).toBeLessThanOrEqual(BUDGETS.webVitals.CLS);
    expect(browser.browserType().name()).toBe('chromium');
  });
}
