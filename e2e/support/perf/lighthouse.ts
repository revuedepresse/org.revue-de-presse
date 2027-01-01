import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, chromium } from '@playwright/test';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse, { desktopConfig, type Result } from 'lighthouse';
import { BUDGETS } from './budgets';

// Far from the site's own timezone, as PageSpeed's browser may be: a page that
// works out a date for itself then disagrees with the one it was served.
const READER_TIMEZONE = 'America/Los_Angeles';

type LighthouseWorkerFixtures = {
  lighthousePort: number;
};

// Lighthouse needs a Chrome whose `/json/*` HTTP API is exposed, which
// Playwright's own never is, so each worker launches one on a port it picks.
export const lighthouseTest = base.extend<{}, LighthouseWorkerFixtures>({
  lighthousePort: [
    async ({}, use) => {
      const chrome = await chromeLauncher.launch({
        chromePath: chromium.executablePath(),
        chromeFlags: [
          '--headless=new',
          '--no-sandbox',
          '--disable-gpu',
          '--disable-dev-shm-usage',
        ],
        envVars: { ...process.env, TZ: READER_TIMEZONE },
      });
      try {
        await use(chrome.port);
      } finally {
        await chrome.kill();
      }
    },
    { scope: 'worker' },
  ],
});

export type FormFactor = 'mobile' | 'desktop';

const REPORTS = 'reports/lighthouse';
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'] as const;
const METRICS = {
  FCP: 'first-contentful-paint',
  LCP: 'largest-contentful-paint',
  TBT: 'total-blocking-time',
  CLS: 'cumulative-layout-shift',
  SI: 'speed-index',
};

// What a local server cannot answer for: how long the host lets a browser keep
// a file, and whether a headless browser can restore a page.
const NOT_HERE = ['cache-insight', 'bf-cache'];

// The fixtures name faces on a host that does not exist.
const NOWHERE = 'https://cdn.example/';

export async function audit(
  url: string,
  port: number,
  formFactor: FormFactor,
  skipped: string[] = [],
): Promise<Result> {
  const ran = await lighthouse(
    url,
    { port, logLevel: 'silent', onlyCategories: [...CATEGORIES], skipAudits: [...NOT_HERE, ...skipped] },
    formFactor === 'desktop' ? desktopConfig : undefined,
  );
  if (!ran) throw new Error(`[lighthouse] ${url}: no report`);
  if (ran.lhr.runtimeError) throw new Error(`[lighthouse] ${url}: ${ran.lhr.runtimeError.message}`);

  return ran.lhr;
}

const scoreOf = (report: Result, category: string): number =>
  Math.round((report.categories[category]?.score ?? 0) * 100);

export const belowFloor = (report: Result): string[] =>
  CATEGORIES.filter((category) => scoreOf(report, category) < BUDGETS.lighthouse[category]).map(
    (category) => `${category} ${scoreOf(report, category)} < ${BUDGETS.lighthouse[category]}`,
  );

export const medianOf = (reports: Result[]): Result => {
  const sorted = [...reports].sort((a, b) => scoreOf(a, 'performance') - scoreOf(b, 'performance'));
  const median = sorted[Math.floor(sorted.length / 2)];
  if (!median) throw new Error('[lighthouse] nothing was measured');

  return median;
};

/** What the page logged as an error, each as "message (address)". */
export const consoleErrors = (report: Result): string[] => {
  const details = report.audits['errors-in-console']?.details;
  if (details?.type !== 'table') return [];

  return details.items.flatMap((item) => {
    const at = item.sourceLocation;
    const url = typeof at === 'object' && 'url' in at ? String(at.url) : '';

    return url.startsWith(NOWHERE) ? [] : [`${String(item.description)} (${url})`];
  });
};

/** The scores, the metrics and what to improve, as PageSpeed Insights words them. */
export const summaryOf = (report: Result, name: string): string => {
  const scores = CATEGORIES.map((category) => `${category} ${scoreOf(report, category)}`).join(' · ');
  const metrics = Object.entries(METRICS).map(
    ([short, id]) => `${short} ${report.audits[id]?.displayValue ?? '?'}`.replace(/\u00a0/g, ' '),
  );
  const improvable = CATEGORIES.flatMap((category) => report.categories[category]?.auditRefs ?? [])
    .filter(({ group }) => group !== 'metrics' && group !== 'hidden')
    .flatMap(({ id }) => report.audits[id] ?? [])
    .filter(({ id, score }) => score !== null && score < 0.9 && id !== 'errors-in-console')
    .map(({ title, displayValue }) => `      - ${title}${displayValue ? ` — ${displayValue}` : ''}`);

  return [`  ▸ ${name}`, `      ${scores}`, `      ${metrics.join(' · ')}`, ...new Set(improvable)].join('\n');
};

export function keepReport(report: Result, html: string, name: string): void {
  mkdirSync(REPORTS, { recursive: true });
  writeFileSync(join(REPORTS, `${name}.json`), JSON.stringify(report));
  writeFileSync(join(REPORTS, `${name}.html`), html);
}
