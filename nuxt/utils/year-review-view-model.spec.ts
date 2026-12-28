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
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(vm.year).toBe(2026);
    expect(vm.listLabel).toBe('Médias français');
  });

  it('leads the coverage with the collected-day count', () => {
    // Against the bundle's own figure rather than a literal: the count grows
    // with every regeneration, and a test that pinned it asserted the date of
    // the last `make year-review` instead of the thing it meant.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(vm.coverage[0]?.label).toMatch(/journées de collecte/i);
    expect(vm.coverage[0]?.value).toBe(String(fr2026.aggregate.coverage.collectedDays));
  });

  it('reports incomplete days, which the French list has none of', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(vm.coverage.some((f) => /incompl/i.test(f.label))).toBe(true);
  });

  it('builds one standings figure and one clock, where there were three', () => {
    // The twelve-line monthly chart is gone into the per-row sparklines, and
    // the unlabelled column chart into the meter list.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(vm.charts).toHaveLength(1);
  });

  it('ranks fewer outlets than it tables', () => {
    // The meter list is cut to the leaders to stay readable. Cutting the table
    // to match would hide the rest of the ranking from exactly the readers who
    // depend on the table, so the table is the longer of the two.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(vm.standings.rows.length).toBe(fr2026.aggregate.standings.length);
    expect(vm.standings.rows.length).toBeGreaterThan(vm.standings.meters.length);
    const ranked = new Set(vm.standings.meters.map((m) => m.label));
    ranked.forEach((label) =>
      expect(vm.standings.rows.some((r) => r.label === label)).toBe(true),
    );
  });

  it('formats every chart value as a string, since the page renders text', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    vm.charts.forEach((chart) => {
      chart.rows.forEach((row) => expect(typeof row.value).toBe('string'));
      (chart.bars ?? []).forEach((bar) => expect(typeof bar.value).toBe('string'));
    });
  });

  it('gives every figure a unique id, so two patterns cannot collide', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    const ids = vm.charts.map((c) => c.figureId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('leaves the comparison to the grid rather than tabling it a second time', () => {
    // The page used to carry its own two-year table. Its rows are now the
    // page's own cell of the comparison grid, which is built from one asset
    // for every page; keeping both printed the same ranks twice and let the
    // two drift apart.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(vm).not.toHaveProperty('comparison');
    expect(JSON.stringify(vm)).not.toContain('Comparaison');
  });

  it('puts no NaN in anything it produces', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    expect(JSON.stringify(vm)).not.toMatch(/NaN|null|Infinity/);
  });
});

describe('yearReviewSitemapEntries', () => {
  it('lists every year and list the registry carries', () => {
    const entries = yearReviewSitemapEntries();

    // Six French (two years, three lists) and the two US reviews, which the
    // suite sees because it runs with the edition flag set.
    expect(entries).toHaveLength(8);
    expect(entries.filter((e) => e.href.startsWith('/fr-FR/revue-de-l-annee-'))).toHaveLength(6);
    expect(entries.map((e) => e.href)).toContain('/en-US/year-in-review-2026');
    expect(entries.map((e) => e.href)).toContain('/en-US/year-in-review-2025');
  });

  it('names the year and the list in each label', () => {
    const labels = yearReviewSitemapEntries().map((e) => e.label);
    expect(labels.some((l) => l.includes('2026') && l.includes('Coop-médias'))).toBe(true);
  });

  it('puts no ranking on any entry', () => {
    yearReviewSitemapEntries().forEach((e) => expect(e.href).not.toContain('classement'));
  });
});

describe('the standings figure', () => {
  it('ranks the top outlets as named bars with their figures', () => {
    // A meter list, not a column chart: the names are domains, the values are
    // printed, and nothing depends on reading a bar against an axis.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);

    expect(vm.standings.meters).toHaveLength(12);
    expect(vm.standings.meters[0]?.label).toBe('mediapart.fr');
    expect(vm.standings.meters[0]?.value).toBe('359');
    // The leader fills the bar; the rest are read against it.
    expect(vm.standings.meters[0]?.share).toBe(1);
    expect(vm.standings.meters[1]?.share).toBeCloseTo(358 / 359, 4);
  });

  it('gives the standings figure an id of its own', () => {
    // The caption is referenced by aria-labelledby, so two figures sharing an
    // id would label each other's group.
    const fr = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);

    expect(fr.standings.figureId).toBe('year-review-2026-presse-francaise-standings');
    expect(fr.charts.every((c) => c.figureId !== fr.standings.figureId)).toBe(true);
  });

  it('gives every row of the full table its own sparkline', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);

    expect(vm.standings.rows).toHaveLength(fr2026.aggregate.standings.length);
    expect(vm.standings.rows[0]?.label).toBe('mediapart.fr');
    expect(vm.standings.rows[0]?.trendPath).toMatch(/^M[\d.,LM-]+$/);
  });

  it('says what a full-height sparkline means', () => {
    // A shape with no scale is decoration. The note carries the shared
    // maximum every row is drawn against.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);

    expect(vm.standings.note).toContain(String(fr2026.charts.trendMax));
  });

  it('keeps the clock, whose form was never the problem', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);

    expect(vm.charts).toHaveLength(1);
    expect(vm.charts[0]?.caption).toContain('Heure de publication');
    expect(vm.charts[0]?.bars).toHaveLength(24);
  });
});

describe('the sparkline for a reader who cannot see it', () => {
  it('summarises each row´s year in words', () => {
    // The drawing is aria-hidden, and the appearances column says nothing
    // about the shape. Without this the trend column is decoration.
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    const mediapart = vm.standings.rows[0]!;

    expect(mediapart.trendLabel).toBe('de 25 à 31 présences par mois');
  });

  it('says so plainly when a month never varied', () => {
    const vm = yearReviewViewModel({ year: 2026, list: 'presse-francaise' }, fr2026);
    const last = vm.standings.rows[vm.standings.rows.length - 1]!;

    expect(last.trendLabel).toMatch(/présences? par mois/);
  });
});
