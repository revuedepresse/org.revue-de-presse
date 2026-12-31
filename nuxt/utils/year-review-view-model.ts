// Turns a year-review bundle into the props the page renders.
//
// This is the one place the aggregate's shape meets the design system's. The
// page knows chart specs and table rows and nothing about standings or
// coverage, which is what keeps the bundle's definition single and lets the
// numbers be asserted here, against the committed aggregates, with no DOM.
//
// Every value crosses as a string: the page renders text, and formatting a
// number at the boundary beats each component deciding for itself.

import { publishedLists } from '@revue-de-presse/addresses';
import { PUBLISHER_LISTS } from './publisher-lists';
import { YEAR_REVIEWS } from './year-reviews';
import { SPARK_BOX, TOP_OUTLETS } from './year-review-bundle';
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

export type ViewModelMeter = { label: string; value: string; share: number };

export type ViewModelStandingRow = {
  label: string;
  value: string;
  share: number;
  trendPath: string;
  // What the sparkline shows, in words. The drawing is aria-hidden and the
  // appearances column says nothing about the shape, so without this the
  // trend column is decoration for anyone not reading it with their eyes.
  trendLabel: string;
};

// The standings, as the one figure that used to be three. A ranked meter list
// of the leaders, then every outlet in a table with its own year beside it.
export type ViewModelStandings = {
  figureId: string;
  caption: string;
  note: string;
  rowHeading: string;
  valueHeading: string;
  trendHeading: string;
  meters: ViewModelMeter[];
  rows: ViewModelStandingRow[];
  sparkWidth: number;
  sparkHeight: number;
};

export type YearReviewViewModel = {
  year: number;
  listLabel: string;
  intro: string;
  coverage: ViewModelRow[];
  standings: ViewModelStandings;
  charts: ViewModelChart[];
};

const listLabelOf = (list: string): string =>
  PUBLISHER_LISTS.find((l) => l.id === list)?.label ?? list;

// French formatting, with the narrow no-break space the locale uses as a
// thousands separator. Fixed rather than Intl-at-render so the server and the
// browser cannot disagree about the same number.
const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

const percent = (share: number): string => `${(share * 100).toFixed(1)} %`;


export const yearReviewViewModel = (
  variant: YearReviewVariant,
  bundle: YearReviewBundle,
): YearReviewViewModel => {
  const { aggregate, charts } = bundle;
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

  const trendByHandle = new Map(charts.trends.map((t) => [t.handle, t.path]));

  const monthsOf = (handle: string): number[] =>
    aggregate.monthly.map((month) => month.byHandle[handle] ?? 0);

  const trendLabelOf = (handle: string): string => {
    const months = monthsOf(handle);
    if (months.length === 0) return 'aucun mois relevé';
    const low = Math.min(...months);
    const high = Math.max(...months);
    if (low === high) {
      return `${number(low)} ${low === 1 ? 'présence' : 'présences'} par mois`;
    }
    return `de ${number(low)} à ${number(high)} présences par mois`;
  };
  // The leader sets the bar: every other outlet is read against the top of
  // this list, which is what a reader compares anyway.
  const leader = aggregate.standings[0]?.appearances ?? 0;
  const shareOfLeader = (appearances: number): number =>
    leader > 0 ? appearances / leader : 0;

  const standings: ViewModelStandings = {
    figureId: `year-review-${variant.year}-${variant.list}-standings`,
    caption: `Présences dans le palmarès quotidien, ${variant.year}`,
    note:
      `Les ${number(Math.min(TOP_OUTLETS, aggregate.standings.length))} premiers, ` +
      `puis le classement complet. La courbe de chaque ligne suit ses présences ` +
      `mois par mois ; toutes sont à la même échelle, ` +
      `${number(charts.trendMax)} présences sur un mois pour la plus haute.`,
    rowHeading: 'Média',
    valueHeading: 'Présences',
    trendHeading: 'Par mois',
    meters: aggregate.standings.slice(0, TOP_OUTLETS).map((outlet) => ({
      label: outlet.handle,
      value: number(outlet.appearances),
      share: shareOfLeader(outlet.appearances),
    })),
    rows: aggregate.standings.map((outlet) => ({
      label: outlet.handle,
      value: number(outlet.appearances),
      share: shareOfLeader(outlet.appearances),
      trendPath: trendByHandle.get(outlet.handle) ?? '',
      trendLabel: trendLabelOf(outlet.handle),
    })),
    sparkWidth: SPARK_BOX.width,
    sparkHeight: SPARK_BOX.height,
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
    standings,
    charts: [clock],
  };

  return model;
};

// Every year-review address, labelled for a human reading a list of links.
// Derived from the registry so a year added there appears without a second
// edit, and carrying no ranking, because the review has only one.
// Only the lists the site publishes: the US review is built and served, but
// while its edition is unpublished it is not an address to advertise.
export const yearReviewSitemapEntries = (): { href: string; label: string }[] => {
  const published = new Set(publishedLists().map((list) => list.id));

  return YEAR_REVIEWS.flatMap((entry) =>
    entry.lists
      .filter((list) => published.has(list))
      .map((list) => ({
        href: yearReviewHtmlPathFor({ year: entry.year, list }),
        label: `${entry.year} — ${listLabelOf(list)}`,
      })),
  );
};
