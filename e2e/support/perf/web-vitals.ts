import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { BUDGETS, type WebVitalsBudget } from './budgets';

// Inject the IIFE bundle so `webVitals` is a page global before any app
// script runs. The package's `exports` field blocks both ./dist/* paths and
// ./package.json — so locate the file directly under node_modules/web-vitals.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const E2E_ROOT = path.resolve(HERE, '../..');
const WEB_VITALS_IIFE = path.join(E2E_ROOT, 'node_modules/web-vitals/dist/web-vitals.iife.js');

export type WebVitalsReport = Partial<
  Record<'LCP' | 'INP' | 'CLS' | 'TTFB' | 'FCP', number>
>;

// The bundle and the listeners go in as one script on purpose: an init
// script runs inside a function of its own, so the bundle's top-level `var
// webVitals` never reaches `window`, and a second script looking for it
// there finds nothing. Registering in the same scope as the declaration is
// what makes the measurements happen at all.
const watcher = (): string => `
${readFileSync(WEB_VITALS_IIFE, 'utf8')}
;(function () {
  window.__vitals = {};
  var set = function (key) {
    return function (metric) { window.__vitals[key] = metric.value; };
  };
  webVitals.onLCP(set('LCP'));
  // INP, like CLS, is only reported when the page goes away. The worst
  // interaction of the run is what INP approximates anyway, so it is read
  // from the event timings directly.
  new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (entry) {
      if (!entry.interactionId) return;
      window.__vitals.INP = Math.max(window.__vitals.INP || 0, entry.duration);
    });
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  // CLS is read from the shifts themselves rather than from the library's
  // report, which only lands when the page is hidden — a state a measuring
  // run never reaches. A page that never shifts then measures 0, which is
  // the true figure, instead of measuring nothing.
  window.__vitals.CLS = 0;
  new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (entry) {
      if (!entry.hadRecentInput) window.__vitals.CLS += entry.value;
    });
  }).observe({ type: 'layout-shift', buffered: true });
  webVitals.onTTFB(set('TTFB'));
  webVitals.onFCP(set('FCP'));
})();
`;

export type Interaction = (page: Page) => Promise<void>;

export async function collectWebVitals(
  page: Page,
  url: string,
  interact?: Interaction,
): Promise<WebVitalsReport> {
  await page.addInitScript({ content: watcher() });

  await page.goto(url);
  await page.waitForLoadState('networkidle');
  // INP is the latency of a real interaction, so a route that has controls
  // worth measuring says how to work them; the rest get a click and a scroll.
  if (interact) await interact(page);
  else await page.mouse.click(10, 10);
  await page.evaluate(() => window.scrollBy(0, 100));
  await page.waitForTimeout(500);

  return page.evaluate(() => (window as unknown as { __vitals: WebVitalsReport }).__vitals);
}

export async function measureN<T>(n: number, fn: () => Promise<T>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(await fn());
  return out;
}

export function medianWebVitals(reports: WebVitalsReport[]): WebVitalsReport {
  const keys: (keyof WebVitalsReport)[] = ['LCP', 'INP', 'CLS', 'TTFB', 'FCP'];
  const result: WebVitalsReport = {};
  for (const k of keys) {
    const values = reports
      .map((r) => r[k])
      .filter((v): v is number => v != null)
      .sort((a, b) => a - b);
    if (values.length > 0) result[k] = values[Math.floor(values.length / 2)];
  }
  return result;
}

// Measured on every run, or the budget below says nothing. INP is left out:
// it needs a real interaction, and a synthesised click does not always
// produce one.
const ALWAYS_MEASURED = ['LCP', 'CLS', 'TTFB', 'FCP'] as const;

export function assertWebVitals(
  report: WebVitalsReport,
  budget: WebVitalsBudget = BUDGETS.webVitals,
  ctx: { project: string; route: string } = { project: '', route: '' },
): void {
  const unmeasured = ALWAYS_MEASURED.filter((k) => report[k] == null);
  if (unmeasured.length > 0) {
    throw new Error(
      `[web-vitals] ${ctx.project} ${ctx.route}: nothing measured for ${unmeasured.join(', ')} — ` +
        'a budget nobody measures passes every build',
    );
  }

  const violations: string[] = [];
  for (const k of ['LCP', 'INP', 'CLS', 'TTFB', 'FCP'] as const) {
    const value = report[k];
    if (value == null) continue;
    const max = budget[k];
    if (value > max) violations.push(`${k}=${value} > ${max}`);
  }
  if (violations.length > 0) {
    throw new Error(`[web-vitals] ${ctx.project} ${ctx.route}: ${violations.join(', ')}`);
  }
}
