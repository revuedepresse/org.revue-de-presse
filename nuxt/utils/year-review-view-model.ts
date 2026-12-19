// Turns a year-review bundle into the props the page renders.
//
// This is the one place the aggregate's shape meets the design system's. The
// page knows chart specs and table rows and nothing about standings or
// coverage, which is what keeps the bundle's definition single and lets the
// numbers be asserted here, against the committed aggregates, with no DOM.
//
// Every value crosses as a string: the page renders text, and formatting a
// number at the boundary beats each component deciding for itself.

import { PUBLISHER_LISTS } from './publisher-lists';
import { YEAR_REVIEWS } from './year-reviews';
import { yearReviewHtmlPathFor, type YearReviewVariant } from './addresses';
import type { YearReviewBundle } from './year-review-bundle';

export type ViewModelRow = { label: string; value: string };

export type ViewModelChart = {
  figureId: string;
  caption: string;
  rowHeading: string;
  valueHeading: string;
  rows: ViewModelRow[];
  width: number;
  height: number;
  bars?: {
    label: string;
    value: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  series?: { label: string; path: string }[];
  ticks?: { label: string; position: number }[];
};

export type YearReviewViewModel = {
  year: number;
  listLabel: string;
  intro: string;
  coverage: ViewModelRow[];
  charts: ViewModelChart[];
  comparison?: { heading: string; note: string; rows: ViewModelRow[] };
};

const listLabelOf = (list: string): string =>
  PUBLISHER_LISTS.find((l) => l.id === list)?.label ?? list;

// French formatting, with the narrow no-break space the locale uses as a
// thousands separator. Fixed rather than Intl-at-render so the server and the
// browser cannot disagree about the same number.
const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

const percent = (share: number): string => `${(share * 100).toFixed(1)} %`;

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export const yearReviewViewModel = (
  variant: YearReviewVariant,
  bundle: YearReviewBundle,
): YearReviewViewModel => {
  const { aggregate, comparison, charts } = bundle;
  const listLabel = listLabelOf(variant.list);

  const coverage: ViewModelRow[] = [
    // The collected-day count comes first: every total below is read against
    // it, and a year of 352 collected days is not a year of 365.
    { label: 'Journées de collecte', value: number(aggregate.coverage.collectedDays) },
    { label: 'Présences relevées', value: number(aggregate.coverage.appearances) },
    { label: 'Médias distincts', value: number(aggregate.standings.length) },
    {
      label: 'Journées incomplètes',
      value: number(aggregate.coverage.daysShortOfTen),
    },
    {
      label: 'Part des trois premiers',
      value: percent(aggregate.concentration.top3Share),
    },
  ];

  const topOutlets: ViewModelChart = {
    figureId: `year-review-${variant.year}-${variant.list}-top`,
    caption: `Présences dans le palmarès quotidien, ${variant.year}`,
    rowHeading: 'Média',
    valueHeading: 'Présences',
    width: charts.topOutlets.width,
    height: charts.topOutlets.height,
    bars: charts.topOutlets.bars.map((bar) => ({
      label: bar.label,
      value: number(bar.value),
      x: bar.x,
      y: bar.y,
      width: bar.width,
      height: bar.height,
    })),
    ticks: charts.topOutlets.ticks.map((tick) => ({
      label: tick.label,
      position: tick.position,
    })),
    // The table is the whole standing, not only the bars that were drawn: the
    // chart is cut to the top outlets to stay readable, and truncating the
    // accessible representation to match would hide the rest from the people
    // who depend on it.
    rows: aggregate.standings.map((outlet) => ({
      label: outlet.handle,
      value: number(outlet.appearances),
    })),
  };

  const monthly: ViewModelChart = {
    figureId: `year-review-${variant.year}-${variant.list}-monthly`,
    caption: `Présences par mois, ${variant.year}`,
    rowHeading: 'Mois',
    valueHeading: 'Présences',
    width: charts.monthly.width,
    height: charts.monthly.height,
    series: charts.monthly.series,
    ticks: charts.monthly.ticks.map((tick) => ({
      label: tick.label,
      position: tick.position,
    })),
    // A month holds its appearances per outlet; the row is their sum, which
    // is the number the line is drawn from.
    rows: aggregate.monthly.map((month) => ({
      label: MONTHS[Number(month.month.slice(5, 7)) - 1] ?? month.month,
      value: number(Object.values(month.byHandle).reduce((sum, n) => sum + n, 0)),
    })),
  };

  const clock: ViewModelChart = {
    figureId: `year-review-${variant.year}-${variant.list}-clock`,
    caption: `Heure de publication, ${variant.year}`,
    rowHeading: 'Heure',
    valueHeading: 'Publications',
    width: charts.clock.width,
    height: charts.clock.height,
    bars: charts.clock.bars.map((bar) => ({
      label: bar.label,
      value: number(bar.value),
      x: bar.x,
      y: bar.y,
      width: bar.width,
      height: bar.height,
    })),
    ticks: charts.clock.ticks.map((tick) => ({
      label: tick.label,
      position: tick.position,
    })),
    rows: aggregate.clock.byHour.map((count, hour) => ({
      label: `${String(hour).padStart(2, '0')} h`,
      value: number(count),
    })),
  };

  const model: YearReviewViewModel = {
    year: variant.year,
    listLabel,
    intro:
      `Les médias de ${listLabel} les plus relayés sur Bluesky en ${variant.year}, ` +
      `relevés sur ${number(aggregate.coverage.collectedDays)} journées de collecte.`,
    coverage,
    charts: [topOutlets, monthly, clock],
  };

  if (comparison) {
    const [before, after] = comparison.years;
    model.comparison = {
      heading: `Comparaison ${before} – ${after}`,
      note: comparison.sharedWindow.equalLength
        ? `Les deux années sont comparées sur la période que toutes deux couvrent, ` +
          `du 4 mars au 18 décembre : ${number(comparison.sharedWindow.daysBefore)} journées ` +
          `de collecte en ${before} comme en ${after}. Des durées identiques, donc aucune ` +
          `pondération — et les totaux annuels, plus hauts, ne sont pas ce qui est comparé ici.`
        : `Les deux années sont comparées sur la période que toutes deux couvrent, ` +
          `du 4 mars au 18 décembre : ${number(comparison.sharedWindow.daysBefore)} journées ` +
          `de collecte en ${before} contre ${number(comparison.sharedWindow.daysAfter)} en ` +
          `${after}. Les durées diffèrent : l'engagement par présence ne dépend pas de la ` +
          `durée, les rangs sont ceux de cette période et non de l'année entière.`,
      rows: comparison.movements.map((movement) => ({
        label: movement.handle,
        value:
          movement.status === 'entered'
            ? `entré (${movement.rankAfter}\u1d49)`
            : movement.status === 'left'
              ? `sorti (${movement.rankBefore}\u1d49 en ${before})`
              : `${movement.rankBefore} → ${movement.rankAfter}`,
      })),
    };
  }

  return model;
};

// Every year-review address, labelled for a human reading a list of links.
// Derived from the registry so a year added there appears without a second
// edit, and carrying no ranking, because the review has only one.
export const yearReviewSitemapEntries = (): { href: string; label: string }[] =>
  YEAR_REVIEWS.flatMap((entry) =>
    entry.lists.map((list) => ({
      href: yearReviewHtmlPathFor({ year: entry.year, list }),
      label: `${entry.year} — ${listLabelOf(list)}`,
    })),
  );
