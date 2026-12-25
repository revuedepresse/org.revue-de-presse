// Turns the week artifact into what the week review renders.
//
// Every week of both years travels in one view model: the scrubber moves
// without fetching, which is what makes 53 weeks feel like one figure rather
// than 53 pages.

import type { YearReviewVariant } from './addresses';
import type { WeekAggregate } from './week-review';
import type { WeekPair, WeekReview } from './week-review-artifact';

export type WeekTick = {
  week: number;
  label: string;
  state: 'both' | 'one' | 'none';
  title: string;
};

export type WeekRow = {
  handle: string;
  rank: string;
  value: string;
  held: boolean;
};

export type WeekColumn = {
  year: number;
  heading: string;
  subheading: string;
  rows: WeekRow[];
  absent?: string;
};

export type WeekPanel = {
  week: number;
  label: string;
  columns: [WeekColumn, WeekColumn];
  summary: string;
  rowHeading: string;
  valueHeading: string;
};

export type WeekReviewViewModel = {
  figureId: string;
  heading: string;
  note: string;
  years: [string, string];
  weeks: WeekTick[];
  panels: WeekPanel[];
  selected: number;
  scrubberLabel: string;
};

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

// Fixed rather than Intl-at-render, so the server and the browser cannot
// disagree about the same date.
const longDate = (ymd: string): string => {
  const [, month, day] = ymd.split('-');
  const index = Number(month) - 1;
  return `${Number(day)}${Number(day) === 1 ? 'er' : ''} ${MONTHS[index] ?? ''}`;
};

const plural = (count: number, one: string, many: string): string =>
  count >= 2 ? many : one;

const stateOf = (pair: WeekPair): WeekTick['state'] => {
  const [before, after] = pair.years;
  if (before && after) return 'both';
  if (before || after) return 'one';
  return 'none';
};

const columnOf = (
  year: number,
  aggregate: WeekAggregate | undefined,
  held: Set<string>,
): WeekColumn => {
  if (!aggregate) {
    return {
      year,
      heading: String(year),
      subheading: '',
      rows: [],
      absent: `Rien de collecté pour cette semaine en ${year}.`,
    };
  }
  return {
    year,
    heading: String(year),
    subheading: `semaine du ${longDate(aggregate.monday)}, ${aggregate.days} ${plural(
      aggregate.days,
      'journée',
      'journées',
    )} collectée${aggregate.days >= 2 ? 's' : ''}`,
    rows: aggregate.entries.map((entry) => ({
      handle: entry.handle,
      rank: String(entry.rank),
      value: `${entry.appearances} ${plural(entry.appearances, 'présence', 'présences')}`,
      held: held.has(entry.handle),
    })),
  };
};

const summaryOf = (pair: WeekPair): string => {
  const [before, after] = pair.years;
  if (!before && !after) return 'Semaine non collectée.';
  if (!before || !after) {
    const year = before ? before.year : after?.year;
    return `Semaine collectée en ${year} seulement : rien à comparer.`;
  }
  const kept = pair.held.length;
  const left = pair.only[0].length;
  const entered = pair.only[1].length;
  return (
    `${kept} ${plural(kept, 'média commun aux deux années', 'médias communs aux deux années')}, ` +
    `${left} ${plural(left, 'sorti', 'sortis')}, ${entered} ${plural(entered, 'entré', 'entrés')}.`
  );
};

export const weekReviewViewModel = (
  review: WeekReview,
  variant: YearReviewVariant,
): WeekReviewViewModel | undefined => {
  const entry = review.lists.find((candidate) => candidate.list === variant.list);
  if (!entry) return undefined;

  const [earlier, later] = review.years;

  const weeks: WeekTick[] = entry.weeks.map((pair) => {
    const state = stateOf(pair);
    return {
      week: pair.week,
      label: `S${pair.week}`,
      state,
      title:
        state === 'both'
          ? `Semaine ${pair.week} : ${earlier} et ${later}`
          : state === 'one'
            ? `Semaine ${pair.week} : une seule année`
            : `Semaine ${pair.week} : non collectée`,
    };
  });

  const panels: WeekPanel[] = entry.weeks.map((pair) => {
    const held = new Set(pair.held);
    return {
      week: pair.week,
      label: `Semaine ${pair.week}`,
      columns: [
        columnOf(earlier, pair.years[0], held),
        columnOf(later, pair.years[1], held),
      ],
      summary: summaryOf(pair),
      rowHeading: 'Média',
      valueHeading: 'Présences',
    };
  });

  // Open on the last week that can actually be compared: a week with one year
  // in it is the least informative thing this page can show first.
  const comparable = weeks.filter((week) => week.state === 'both');
  const selected = comparable[comparable.length - 1]?.week ?? weeks[0]?.week ?? 1;

  return {
    figureId: `week-review-${entry.list}`,
    heading: `Semaine par semaine, ${earlier} contre ${later}`,
    note:
      `Chaque semaine porte son propre classement. Les deux années sont ` +
      `appariées par numéro de semaine, donc la même semaine se lit côte à côte.`,
    years: [String(earlier), String(later)],
    weeks,
    panels,
    selected,
    scrubberLabel: 'Semaine',
  };
};
