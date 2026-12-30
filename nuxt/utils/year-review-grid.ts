// The two years read across every list and every ranking, as one grid.
//
// A year-review page answers "who led this list, on this ranking, this year".
// The grid answers the question above it: does the answer depend on the list,
// or on the ranking? That is a comparison of comparisons, so it is built once
// for the pair of years rather than per page — with only two years collected,
// every page shows the same grid, and each marks its own cell.
//
// Its shape comes from the registry, not from the data: YEAR_REVIEW_CELLS is
// the full product of lists and rankings, so the pair nothing was collected
// for keeps its place and is labelled. Dropping it would leave five cells that
// read as five equals, and the reader would never learn that the French media
// list has only one ranking to be read on.
//
// Pure, like everything it reads.

import type { PublisherListId } from './publisher-lists';
import type { Ranking } from './rankings';
import { YEAR_REVIEW_CELLS } from './year-reviews';
import type { YearReviewAggregate } from './year-review';
import { compareYears, type YearComparison } from './year-review-comparison';
import type { ChartGeometry, SlopegraphGeometry } from './ports/geometry';

// The same nominal box the other figures use: a viewBox, not pixels.
const BOX = { width: 100, height: 50 } as const;

export type GridCellInput = {
  list: PublisherListId;
  ranking: Ranking;
  // Both already restricted to the shared window; see withinSharedWindow.
  before?: YearReviewAggregate;
  after?: YearReviewAggregate;
};

// How much the cell's ranking moved between the two years. The one number per
// cell that makes the grid scannable: churn is what differs between a list
// that settled and a list that churned, and between the two rankings.
export type CellChurn = {
  entered: number;
  left: number;
  held: number;
  // Over the held outlets alone. Averaging over entered and left ones would
  // divide a sum of movements by a count that includes outlets with none.
  meanAbsoluteMovement: number;
};

export type ComparisonGridCell = { list: PublisherListId; ranking: Ranking } & (
  | {
      status: 'collected';
      comparison: YearComparison;
      slopegraph: SlopegraphGeometry;
      churn: CellChurn;
    }
  | { status: 'not-collected' }
);

export type ComparisonGrid = {
  years: [number, number];
  cells: ComparisonGridCell[];
};

// The pairs the collection holds, in the grid's own reading order. The
// generator walks these to know what to read off disk.
export const collectedCells = (): { list: PublisherListId; ranking: Ranking }[] =>
  YEAR_REVIEW_CELLS.filter((cell) => cell.collected).map(({ list, ranking }) => ({
    list,
    ranking,
  }));

const churnOf = (comparison: YearComparison): CellChurn => {
  const held = comparison.movements.filter((m) => m.status === 'held');
  const total = held.reduce((sum, m) => sum + Math.abs(m.movement ?? 0), 0);
  return {
    entered: comparison.movements.filter((m) => m.status === 'entered').length,
    left: comparison.movements.filter((m) => m.status === 'left').length,
    held: held.length,
    meanAbsoluteMovement: held.length > 0 ? total / held.length : 0,
  };
};

export const buildComparisonGrid = (opts: {
  years: [number, number];
  cells: GridCellInput[];
  geometry: ChartGeometry;
}): ComparisonGrid => {
  const supplied = new Map(
    opts.cells.map((cell) => [`${cell.list}/${cell.ranking}`, cell] as const),
  );

  const cells: ComparisonGridCell[] = YEAR_REVIEW_CELLS.map(({ list, ranking, collected }) => {
    // The registry decides, not the input: an aggregate offered for a pair
    // nothing was collected for is ignored rather than promoted into a cell.
    if (!collected) return { list, ranking, status: 'not-collected' };

    const input = supplied.get(`${list}/${ranking}`);
    if (!input?.before || !input?.after) {
      // Not 'not-collected': the registry says this pair exists, so a missing
      // aggregate is a generator fault, and publishing it as an absence would
      // state something false about the collection.
      throw new Error(
        `year-review grid: no aggregates for ${list}/${ranking}, which the registry declares collected`,
      );
    }

    const comparison = compareYears(input.before, input.after);
    return {
      list,
      ranking,
      status: 'collected',
      comparison,
      slopegraph: opts.geometry.slopegraphGeometry({
        movements: comparison.movements,
        ...BOX,
      }),
      churn: churnOf(comparison),
    };
  });

  return { years: opts.years, cells };
};
