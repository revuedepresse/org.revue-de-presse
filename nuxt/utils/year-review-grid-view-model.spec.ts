import { describe, expect, it } from 'vitest';
import { yearReviewGridViewModel } from './year-review-grid-view-model';
import { buildComparisonGrid, collectedCells, type GridCellInput } from './year-review-grid';
import { aggregateYear, type YearReviewAggregate } from './year-review';
import type { PublisherListId } from './publisher-lists';
import { customChartGeometry } from './adapters/custom/geometry';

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

const gridOf = (before: string[], after: string[]) =>
  buildComparisonGrid({
    geometry: customChartGeometry,
    years: [2025, 2026],
    cells: collectedCells().map(
      ({ list, ranking }): GridCellInput => ({
        list,
        ranking,
        before: aggregateWith(before, 2025, list),
        after: aggregateWith(after, 2026, list),
      }),
    ),
  });

describe('the grid view model', () => {
  it('names the years on the two spines', () => {
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });

    expect(model.spines).toEqual([{ label: '2025' }, { label: '2026' }]);
  });

  it('titles each cell by its list and its ranking', () => {
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });

    expect(model.cells.map((cell) => cell.title)).toEqual([
      'Médias français — Fin de journée',
      'Médias français — Première mesure',
      'Coop-médias — Fin de journée',
      'Coop-médias — Première mesure',
      'Médias français + Coop-médias — Fin de journée',
      'Médias français + Coop-médias — Première mesure',
    ]);
  });

  it('marks the cell the page is itself showing', () => {
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), {
      year: 2026,
      list: 'medias-societaires-coop-medias',
    });

    const current = model.cells.filter((cell) => cell.current);
    expect(current).toHaveLength(1);
    expect(current[0]?.title).toBe('Coop-médias — Fin de journée');
  });

  it('says in words why the uncollected cell is empty', () => {
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });
    const empty = model.cells.find((cell) => !cell.collected)!;

    expect(empty.title).toBe('Médias français — Première mesure');
    expect(empty.note).toBe('Non collecté sur cette liste');
    expect(empty.slopes).toEqual([]);
    expect(empty.rows).toEqual([]);
  });

  it('draws a held outlet as a line between its two ranks', () => {
    const model = yearReviewGridViewModel(gridOf(['a', 'b'], ['b', 'a']), {
      year: 2026,
      list: 'presse-francaise',
    });
    const cell = model.cells.find((c) => c.collected)!;

    const a = cell.slopes.find((slope) => slope.label === 'a')!;
    expect(a.x1).toBe(0);
    expect(a.y1).toBe(0);
    expect(a.x2).toBe(100);
    expect(a.y2).toBe(50);
    expect(a.direction).toBe('fell');
  });

  it('draws an outlet that entered or left as a mark, not a line', () => {
    const model = yearReviewGridViewModel(gridOf(['a', 'b'], ['a', 'c']), {
      year: 2026,
      list: 'presse-francaise',
    });
    const cell = model.cells.find((c) => c.collected)!;

    expect(cell.slopes.map((slope) => slope.label)).toEqual(['a']);
    expect(cell.marks).toEqual([
      { label: 'c', status: 'entered', x: 100, y: 50 },
      { label: 'b', status: 'left', x: 0, y: 50 },
    ]);
  });

  it('states the cell´s churn as a figure a reader can compare across cells', () => {
    const model = yearReviewGridViewModel(gridOf(['a', 'b'], ['a', 'c']), {
      year: 2026,
      list: 'presse-francaise',
    });
    const cell = model.cells.find((c) => c.collected)!;

    expect(cell.churn).toBe('1 entrée, 1 sortie, mouvement moyen de 0,0 rang');
  });

  it('direct-labels the biggest movers and no others', () => {
    // Five held outlets reversed: the labels go to the largest absolute
    // movements, so a figure of fifty lines still names the ones worth naming.
    const model = yearReviewGridViewModel(
      gridOf(['a', 'b', 'c', 'd', 'e'], ['e', 'd', 'c', 'b', 'a']),
      { year: 2026, list: 'presse-francaise' },
    );
    const cell = model.cells.find((c) => c.collected)!;

    // Named in a line beneath the plot rather than pinned to the line's end:
    // two movers at neighbouring ranks printed on top of each other, and a
    // label nudged clear of the collision points at the wrong line.
    expect(cell.movers).toEqual([
      { label: 'e', movement: '+4', direction: 'climbed' },
      { label: 'd', movement: '+2', direction: 'climbed' },
      { label: 'a', movement: '−4', direction: 'fell' },
      { label: 'b', movement: '−2', direction: 'fell' },
    ]);
  });

  it('tables every outlet with the ranks it is drawn from', () => {
    const model = yearReviewGridViewModel(gridOf(['a', 'b'], ['a', 'c']), {
      year: 2026,
      list: 'presse-francaise',
    });
    const cell = model.cells.find((c) => c.collected)!;

    expect(cell.rows).toEqual([
      { label: 'a', value: '1 → 1' },
      { label: 'c', value: 'entré (2ᵉ)' },
      { label: 'b', value: 'sorti (2ᵉ en 2025)' },
    ]);
  });
});

describe('what the grid says about the window it compared', () => {
  it('heads the grid with the pair of years', () => {
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });

    expect(model.heading).toBe('Comparaison 2025 – 2026');
  });

  it('states the window in dates, and leaves the day counts to each cell', () => {
    // The cells do not share a day count: a list collected on 303 days sits
    // beside one collected on 299, so one figure at the top of the grid
    // would be wrong for some of the cells under it.
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });

    expect(model.note).toContain('4 mars');
    expect(model.note).toContain('18 décembre');
    expect(model.note).not.toMatch(/\d+ journées de collecte en 2025/);
  });

  it('gives each collected cell the day counts it was itself built from', () => {
    const model = yearReviewGridViewModel(gridOf(['a', 'b'], ['a', 'b', 'c']), {
      year: 2026,
      list: 'presse-francaise',
    });
    const cell = model.cells.find((c) => c.collected)!;

    expect(cell.window).toBe('2 journées en 2025, 3 en 2026');
  });

  it('gives the uncollected cell no window to speak of', () => {
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });
    const empty = model.cells.find((c) => !c.collected)!;

    expect(empty.window).toBeUndefined();
  });
});

describe('the grid´s table headings', () => {
  it('names the columns of every cell´s table once, for the whole grid', () => {
    // One pair of headings rather than one per cell: the six tables carry the
    // same two columns, and the component renders them from here.
    const model = yearReviewGridViewModel(gridOf(['a'], ['a']), { year: 2026, list: 'presse-francaise' });

    expect(model.rowHeading).toBe('Média');
    expect(model.valueHeading).toBe('Rang');
  });
});

describe('colour marks the named movers, not every outlet that shifted', () => {
  // A cell holds 33 to 57 outlets on the real data, and all but a handful
  // move by one to four ranks. Colouring each by direction made a plaid of
  // green and red in which no line could be followed and the few real
  // movements were indistinguishable from the shuffle around them.

  it('emphasises only the outlets it names', () => {
    const model = yearReviewGridViewModel(
      gridOf(
        ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        ['e', 'a', 'c', 'g', 'b', 'f', 'd'],
      ),
      { year: 2026, list: 'presse-francaise' },
    );
    const cell = model.cells.find((c) => c.collected)!;

    const emphasised = cell.slopes.filter((s) => s.emphasis === 'mover');
    const named = cell.movers.map((m) => m.label).sort();

    expect(emphasised.length).toBeGreaterThan(0);
    expect(emphasised.map((s) => s.label).sort()).toEqual(named);
  });

  it('leaves every other outlet as context', () => {
    const model = yearReviewGridViewModel(
      gridOf(
        ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        ['e', 'a', 'c', 'g', 'b', 'f', 'd'],
      ),
      { year: 2026, list: 'presse-francaise' },
    );
    const cell = model.cells.find((c) => c.collected)!;

    const context = cell.slopes.filter((s) => s.emphasis === 'context');
    expect(context.length).toBeGreaterThan(0);
    // Context keeps its direction, so the tooltip and the table still say
    // which way it went — it simply is not given a colour of its own.
    expect(context.every((s) => s.direction !== undefined)).toBe(true);
  });

  it('names two each way, so a coloured line always has a name', () => {
    const model = yearReviewGridViewModel(
      gridOf(
        ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        ['e', 'a', 'c', 'g', 'b', 'f', 'd'],
      ),
      { year: 2026, list: 'presse-francaise' },
    );
    const cell = model.cells.find((c) => c.collected)!;

    expect(cell.movers.filter((m) => m.direction === 'climbed')).toHaveLength(2);
    expect(cell.movers.filter((m) => m.direction === 'fell')).toHaveLength(2);
  });

  it('names what there is when a cell has fewer movers than that', () => {
    const model = yearReviewGridViewModel(gridOf(['a', 'b'], ['b', 'a']), {
      year: 2026,
      list: 'presse-francaise',
    });
    const cell = model.cells.find((c) => c.collected)!;

    expect(cell.movers).toHaveLength(2);
    expect(cell.slopes.filter((s) => s.emphasis === 'mover')).toHaveLength(2);
  });
});
