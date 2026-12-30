import { describe, expect, it } from 'vitest';
import { buildComparisonGrid, collectedCells, type GridCellInput } from './year-review-grid';
import { aggregateYear, type YearReviewAggregate } from './year-review';
import type { PublisherListId } from './publisher-lists';
import type { Ranking } from './rankings';
import { customChartGeometry } from './adapters/custom/geometry';

// An aggregate whose standings are exactly these handles, in this order.
const aggregateWith = (
  handles: string[],
  year: number,
  list: PublisherListId = 'presse-francaise',
): YearReviewAggregate =>
  aggregateYear({
    year,
    list,
    days: handles.map((handle, i) => ({
      day: `${year}-04-${String(i + 1).padStart(2, '0')}`,
      records: Array.from({ length: handles.length - i }, () => ({
        screen_name: handle,
        likes: 1,
        reposts: 0,
        date: `${year}-04-${String(i + 1).padStart(2, '0')}T09:00:00`,
      })),
    })),
  });

// Every cell the registry declares collected, filled with the same two years.
const filled = (before: string[], after: string[]): GridCellInput[] =>
  collectedCells().map(({ list, ranking }) => ({
    list,
    ranking,
    before: aggregateWith(before, 2025, list),
    after: aggregateWith(after, 2026, list),
  }));

describe('the comparison grid', () => {
  it('lays out every list-and-ranking pair, the uncollected one included', () => {
    const grid = buildComparisonGrid({ geometry: customChartGeometry, years: [2025, 2026], cells: filled(['a', 'b'], ['b', 'a']) });

    expect(grid.cells).toHaveLength(6);
    expect(grid.cells.map((cell) => `${cell.list}/${cell.ranking}/${cell.status}`)).toEqual([
      'presse-francaise/end-of-day/collected',
      'presse-francaise/first-sighting/not-collected',
      'medias-societaires-coop-medias/end-of-day/collected',
      'medias-societaires-coop-medias/first-sighting/collected',
      'presse-francaise-et-medias-societaires-coop-medias/end-of-day/collected',
      'presse-francaise-et-medias-societaires-coop-medias/first-sighting/collected',
    ]);
  });

  it('carries the years it compared', () => {
    const grid = buildComparisonGrid({ geometry: customChartGeometry, years: [2025, 2026], cells: filled(['a'], ['a']) });
    expect(grid.years).toEqual([2025, 2026]);
  });

  it('draws a slopegraph from the cell´s own movements', () => {
    const grid = buildComparisonGrid({ geometry: customChartGeometry, years: [2025, 2026], cells: filled(['a', 'b'], ['b', 'a']) });
    const cell = grid.cells.find((c) => c.status === 'collected')!;

    if (cell.status !== 'collected') throw new Error('unreachable');
    const a = cell.slopegraph.lines.find((line) => line.label === 'a')!;
    expect(a.before?.rank).toBe(1);
    expect(a.after?.rank).toBe(2);
    expect(a.direction).toBe('fell');
  });

  it('counts the churn each cell shows, so the cells can be read against each other', () => {
    // 'a' holds, 'b' leaves, 'c' enters: one in, one out, and a held outlet
    // that did not move.
    const grid = buildComparisonGrid({
      geometry: customChartGeometry,
      years: [2025, 2026],
      cells: filled(['a', 'b'], ['a', 'c']),
    });
    const cell = grid.cells.find((c) => c.status === 'collected')!;

    if (cell.status !== 'collected') throw new Error('unreachable');
    expect(cell.churn.entered).toBe(1);
    expect(cell.churn.left).toBe(1);
    expect(cell.churn.held).toBe(1);
    expect(cell.churn.meanAbsoluteMovement).toBe(0);
  });

  it('averages absolute movement over the outlets that held a rank in both years', () => {
    // 'a' 1->3 and 'c' 3->1 move two ranks each; 'b' holds 2. Mean |movement|
    // over the three held outlets is 4/3, and never over the whole grid.
    const grid = buildComparisonGrid({
      geometry: customChartGeometry,
      years: [2025, 2026],
      cells: filled(['a', 'b', 'c'], ['c', 'b', 'a']),
    });
    const cell = grid.cells.find((c) => c.status === 'collected')!;

    if (cell.status !== 'collected') throw new Error('unreachable');
    expect(cell.churn.held).toBe(3);
    expect(cell.churn.meanAbsoluteMovement).toBeCloseTo(4 / 3, 5);
  });

  it('refuses to publish a cell the registry promised but the generator did not fill', () => {
    // A missing aggregate for a declared cell is a generator fault. Rendering
    // it as "not collected" would publish a hole as though it were a fact
    // about the collection.
    expect(() =>
      buildComparisonGrid({
        geometry: customChartGeometry,
        years: [2025, 2026],
        cells: filled(['a'], ['a']).filter((cell) => cell.list !== 'medias-societaires-coop-medias'),
      }),
    ).toThrow(/coop-medias/);
  });

  it('ignores an aggregate offered for a cell nothing was collected for', () => {
    // The registry is the authority on what exists; a stray aggregate for
    // fr/first-sighting must not conjure a sixth collected cell.
    const stray: GridCellInput = {
      list: 'presse-francaise',
      ranking: 'first-sighting' as Ranking,
      before: aggregateWith(['a'], 2025),
      after: aggregateWith(['a'], 2026),
    };
    const grid = buildComparisonGrid({
      geometry: customChartGeometry,
      years: [2025, 2026],
      cells: [...filled(['a'], ['a']), stray],
    });

    const cell = grid.cells.find((c) => c.list === 'presse-francaise' && c.ranking === 'first-sighting')!;
    expect(cell.status).toBe('not-collected');
  });
});

describe('collectedCells', () => {
  it('names the five pairs the collection actually holds', () => {
    expect(collectedCells()).toEqual([
      { list: 'presse-francaise', ranking: 'end-of-day' },
      { list: 'medias-societaires-coop-medias', ranking: 'end-of-day' },
      { list: 'medias-societaires-coop-medias', ranking: 'first-sighting' },
      { list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'end-of-day' },
      { list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'first-sighting' },
    ]);
  });
});
