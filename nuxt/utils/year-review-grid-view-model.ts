// The comparison grid, turned into the props the grid component renders.
//
// The companion of year-review-view-model.ts, for the artifact that spans
// pages rather than the one a page is about. Same contract: every value
// crosses as a string, every coordinate arrives computed, and the component
// below holds no scales and no formatting of its own.
//
// Two shapes come out of one slopegraph, because two things are drawn. An
// outlet present in both years is a line between two ranks; an outlet that
// entered or left is a mark at the one rank it held. Splitting them here keeps
// the component from having to ask whether an endpoint exists.

import { PUBLISHER_LISTS, type PublisherListId } from './publisher-lists';
import { RANKING_CHOICES, type Ranking } from './rankings';
import type { ComparisonGrid, ComparisonGridCell } from './year-review-grid';
import type { SlopeLine } from './year-review-geometry';

export type GridSlope = {
  label: string;
  // 'mover' is named beneath the plot and carries a colour; 'context' is the
  // field it moved through.
  emphasis: 'mover' | 'context';
  direction: 'climbed' | 'fell' | 'flat';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type GridMark = {
  label: string;
  status: 'entered' | 'left';
  x: number;
  y: number;
};

export type GridMover = {
  label: string;
  movement: string;
  direction: 'climbed' | 'fell';
};

export type GridRow = { label: string; value: string };

export type GridCellViewModel = {
  figureId: string;
  title: string;
  collected: boolean;
  // True for the cell the page showing the grid is itself about.
  current: boolean;
  note?: string;
  churn?: string;
  // The day counts this cell was built from. Per cell, never per grid: the
  // lists were not collected on the same number of days, so one figure above
  // the grid would be wrong for some of the cells beneath it.
  window?: string;
  width: number;
  height: number;
  slopes: GridSlope[];
  marks: GridMark[];
  movers: GridMover[];
  rows: GridRow[];
};

export type YearReviewGridViewModel = {
  years: [number, number];
  heading: string;
  note: string;
  rowHeading: string;
  valueHeading: string;
  spines: [{ label: string }, { label: string }];
  cells: GridCellViewModel[];
};

const listLabelOf = (list: PublisherListId): string =>
  PUBLISHER_LISTS.find((l) => l.id === list)?.label ?? list;

const rankingLabelOf = (ranking: Ranking): string =>
  RANKING_CHOICES.find((choice) =>
    ranking === 'end-of-day' ? choice.id === 'fin-de-journee' : choice.id === 'premiere-mesure',
  )?.label ?? ranking;

// French decimals, fixed rather than Intl-at-render, so the server and the
// browser cannot disagree about the same number.
const decimal = (value: number): string => value.toFixed(1).replace('.', ',');

const signed = (movement: number): string =>
  movement > 0 ? `+${movement}` : `\u2212${Math.abs(movement)}`;

const plural = (count: number, one: string, many: string): string =>
  count >= 2 ? many : one;

const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

const slopesOf = (lines: SlopeLine[], named: Set<string>): GridSlope[] =>
  lines.flatMap((line) =>
    line.before && line.after
      ? [
          {
            label: line.label,
            direction: line.direction ?? 'flat',
            // Colour is spent on the outlets the cell names underneath, and
            // on no others. A cell carries 33 to 57 lines on the real data
            // and nearly all of them shift by a rank or four; giving each a
            // colour by direction made a plaid in which neither the shuffle
            // nor the few real movements could be read.
            emphasis: named.has(line.label) ? ('mover' as const) : ('context' as const),
            x1: line.before.x,
            y1: line.before.y,
            x2: line.after.x,
            y2: line.after.y,
          },
        ]
      : [],
  );

const marksOf = (lines: SlopeLine[]): GridMark[] =>
  lines.flatMap((line): GridMark[] => {
    if (line.status === 'entered' && line.after) {
      return [{ label: line.label, status: 'entered' as const, x: line.after.x, y: line.after.y }];
    }
    if (line.status === 'left' && line.before) {
      return [{ label: line.label, status: 'left' as const, x: line.before.x, y: line.before.y }];
    }
    return [];
  });

// The two climbers and two fallers worth naming. Every one of them is also
// the only sort of line given a colour, so the figure never asks the reader
// to tell apart a hue it has not named. A cell is a small multiple — six
// share a page — so a third pair would crowd the line beneath the plot; the
// table carries everyone else.
const MOVERS_PER_DIRECTION = 2;

const moversOf = (lines: SlopeLine[]): GridMover[] => {
  const held = lines.filter(
    (line) => line.movement !== undefined && line.after !== undefined && line.movement !== 0,
  );
  const pick = (
    sort: (a: SlopeLine, b: SlopeLine) => number,
    direction: 'climbed' | 'fell',
  ): GridMover[] => {
    return [...held]
      .filter((line) => line.direction === direction)
      .sort(sort)
      .slice(0, MOVERS_PER_DIRECTION)
      .map((line) => ({ label: line.label, movement: signed(line.movement ?? 0), direction }));
  };

  return [
    ...pick((a, b) => (b.movement ?? 0) - (a.movement ?? 0), 'climbed'),
    ...pick((a, b) => (a.movement ?? 0) - (b.movement ?? 0), 'fell'),
  ];
};

const cellViewModel = (
  cell: ComparisonGridCell,
  years: [number, number],
  current: { year: number; list: PublisherListId },
): GridCellViewModel => {
  const title = `${listLabelOf(cell.list)} — ${rankingLabelOf(cell.ranking)}`;
  const figureId = `year-review-grid-${cell.list}-${cell.ranking}`;
  // The page's own reading: its list on the default ranking, which is the only
  // one a year-review address names.
  const isCurrent =
    cell.status === 'collected' &&
    cell.list === current.list &&
    cell.ranking === 'end-of-day';

  if (cell.status === 'not-collected') {
    return {
      figureId,
      title,
      collected: false,
      current: false,
      note: 'Non collecté sur cette liste',
      width: 100,
      height: 50,
      slopes: [],
      marks: [],
      movers: [],
      rows: [],
    };
  }

  const [before] = years;
  const { churn } = cell;
  // Computed before the slopes: the named movers are exactly the lines that
  // get a colour, so one list decides both.
  const movers = moversOf(cell.slopegraph.lines);

  return {
    figureId,
    title,
    collected: true,
    current: isCurrent,
    churn:
      `${churn.entered} ${plural(churn.entered, 'entrée', 'entrées')}, ` +
      `${churn.left} ${plural(churn.left, 'sortie', 'sorties')}, ` +
      `mouvement moyen de ${decimal(churn.meanAbsoluteMovement)} ` +
      `${plural(churn.meanAbsoluteMovement, 'rang', 'rangs')}`,
    window:
      `${number(cell.comparison.sharedWindow.daysBefore)} ` +
      `${plural(cell.comparison.sharedWindow.daysBefore, 'journée', 'journées')} en ${before}, ` +
      `${number(cell.comparison.sharedWindow.daysAfter)} en ${years[1]}`,
    width: cell.slopegraph.width,
    height: cell.slopegraph.height,
    slopes: slopesOf(cell.slopegraph.lines, new Set(movers.map((m) => m.label))),
    marks: marksOf(cell.slopegraph.lines),
    movers,
    rows: cell.comparison.movements.map((movement) => ({
      label: movement.handle,
      value:
        movement.status === 'entered'
          ? `entré (${movement.rankAfter}\u1d49)`
          : movement.status === 'left'
            ? `sorti (${movement.rankBefore}\u1d49 en ${before})`
            : `${movement.rankBefore} → ${movement.rankAfter}`,
    })),
  };
};

export const yearReviewGridViewModel = (
  grid: ComparisonGrid,
  current: { year: number; list: PublisherListId },
): YearReviewGridViewModel => ({
  years: grid.years,
  heading: `Comparaison ${grid.years[0]} – ${grid.years[1]}`,
  rowHeading: 'Média',
  valueHeading: 'Rang',
  // Dates, not counts. The window is the same calendar span for every cell,
  // which is what makes the cells comparable; how many days each cell actually
  // holds inside it differs, and each says so for itself.
  note:
    'Chaque cellule compare les deux années sur la période que toutes deux couvrent, ' +
    'du 4 mars au 18 décembre. Un trait relie le rang d’un média en ' +
    `${grid.years[0]} à son rang en ${grid.years[1]} ; sa couleur en donne le sens, ` +
    'et un point marque une entrée ou une sortie du classement. Le nombre de ' +
    'journées de collecte diffère d’une liste à l’autre : chaque cellule indique le sien.',
  spines: [{ label: String(grid.years[0]) }, { label: String(grid.years[1]) }],
  cells: grid.cells.map((cell) => cellViewModel(cell, grid.years, current)),
});
