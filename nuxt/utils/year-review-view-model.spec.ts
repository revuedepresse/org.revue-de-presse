import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { yearReviewViewModel, yearReviewSitemapEntries } from './year-review-view-model';
import type { YearReviewBundle } from './year-review-bundle';

const here = dirname(fileURLToPath(import.meta.url));
const bundleOf = (name: string): YearReviewBundle =>
  JSON.parse(readFileSync(join(here, '..', 'server', 'assets', 'revue-de-l-annee', name), 'utf-8'));

// Read against the committed aggregates rather than a fixture: a view model
// that only ever meets a hand-written bundle is untested against the data the
// page will actually be given.
const fr2026 = bundleOf('2026-fr.json');
const fr2025 = bundleOf('2025-fr.json');

describe('yearReviewViewModel', () => {
  it('names the year and the list', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    expect(vm.year).toBe(2026);
    expect(vm.listLabel).toBe('Médias français');
  });

  it('leads the coverage with the collected-day count', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    expect(vm.coverage[0]?.value).toBe('352');
  });

  it('reports incomplete days, which the French list has none of', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    expect(vm.coverage.some((f) => /incompl/i.test(f.label))).toBe(true);
  });

  it('builds three figures', () => {
    expect(yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026).charts).toHaveLength(3);
  });

  it('tables the whole standing, not only the bars it drew', () => {
    // The chart is cut to the top outlets to stay readable. Cutting the table
    // to match would hide the rest of the ranking from exactly the readers who
    // depend on the table, so the table is the longer of the two.
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    const top = vm.charts[0]!;
    expect(top.bars!.length).toBeGreaterThan(0);
    expect(top.rows.length).toBe(fr2026.aggregate.standings.length);
    expect(top.rows.length).toBeGreaterThan(top.bars!.length);
    const drawn = new Set(top.bars!.map((b) => b.label));
    drawn.forEach((label) => expect(top.rows.some((r) => r.label === label)).toBe(true));
  });

  it('formats every chart value as a string, since the page renders text', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    vm.charts.forEach((chart) => {
      chart.rows.forEach((row) => expect(typeof row.value).toBe('string'));
      (chart.bars ?? []).forEach((bar) => expect(typeof bar.value).toBe('string'));
    });
  });

  it('gives every figure a unique id, so two patterns cannot collide', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    const ids = vm.charts.map((c) => c.figureId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('carries the comparison when the bundle has one', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    expect(vm.comparison?.heading).toContain('2025');
    expect(vm.comparison?.rows.length).toBeGreaterThan(0);
  });

  it('omits the comparison for the first year, which has nothing to compare', () => {
    const vm = yearReviewViewModel({ year: 2025, list: 'fr' }, fr2025);
    expect(vm.comparison).toBeUndefined();
  });

  it('states the shared window in the comparison note, not just the counts', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    expect(vm.comparison?.note).toContain('290');
  });

  it('puts no NaN in anything it produces', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'fr' }, fr2026);
    expect(JSON.stringify(vm)).not.toMatch(/NaN|null|Infinity/);
  });
});

describe('yearReviewSitemapEntries', () => {
  it('lists every year and list the registry carries', () => {
    const entries = yearReviewSitemapEntries();
    expect(entries).toHaveLength(6);
    expect(entries.every((e) => e.href.startsWith('/revue-de-l-annee-'))).toBe(true);
  });

  it('names the year and the list in each label', () => {
    const labels = yearReviewSitemapEntries().map((e) => e.label);
    expect(labels.some((l) => l.includes('2026') && l.includes('Coop-médias'))).toBe(true);
  });

  it('puts no ranking on any entry', () => {
    yearReviewSitemapEntries().forEach((e) => expect(e.href).not.toContain('classement'));
  });
});
