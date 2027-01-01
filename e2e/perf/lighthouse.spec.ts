import { expect } from '@playwright/test';
import { generateReport } from 'lighthouse';
import {
  audit,
  belowFloor,
  consoleErrors,
  keepReport,
  lighthouseTest as test,
  medianOf,
  summaryOf,
} from '../support/perf/lighthouse';
import { RUNS_PER_MEASUREMENT } from '../support/perf/budgets';
import { PAGES } from '../fixtures/pages';

// One page of each kind, which is what a push that touches a page measures.
const ONE_OF_EACH = new Set([
  'home',
  'day-localized',
  'sources',
  'legal',
  'year-review',
  'archive',
  'sitemap',
]);

// Pages that ask not to be indexed.
const UNLISTED = new Set(['live']);

const AUDITED = [
  ...PAGES,
  { id: 'archive', path: '/archives/2025-03' },
  { id: 'sitemap', path: '/plan-du-site' },
  { id: 'live', path: '/en-direct' },
  { id: 'newsletter', path: '/lettre-quotidienne' },
];

for (const { id, path } of AUDITED) {
  const tag = ONE_OF_EACH.has(id) ? ['@each-kind'] : [];

  test(`lighthouse: ${id}`, { tag }, async ({ lighthousePort, baseURL }, info) => {
    test.setTimeout(120_000);
    const url = new URL(path, baseURL).toString();
    const formFactor = info.project.name.includes('mobile') ? 'mobile' : 'desktop';

    const measure = () => audit(url, lighthousePort, formFactor, UNLISTED.has(id) ? ['is-crawlable'] : []);

    // A page over every floor is measured once. Under one, it is measured
    // again and judged on its median: a busy computer slows a single run.
    const reports = [await measure()];
    if (reports.some((report) => belowFloor(report).length > 0)) {
      while (reports.length < RUNS_PER_MEASUREMENT) reports.push(await measure());
    }

    const report = medianOf(reports);
    keepReport(report, generateReport(report, 'html'), `${formFactor}-${id}`);
    console.log(summaryOf(report, `${id}, ${formFactor}`));

    expect.soft(belowFloor(report), `${path}: a score is under its floor`).toEqual([]);
    expect.soft(reports.flatMap(consoleErrors), `${path}: the page logs errors`).toEqual([]);
  });
}
