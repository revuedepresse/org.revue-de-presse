// Turns the week artifact into what the week review renders.
//
// Every week of both years travels in one view model: the scrubber moves
// without fetching, which is what makes 53 weeks feel like one figure rather
// than 53 pages.

import { datedPath, type YearReviewVariant } from './addresses';
import type { PublisherListId } from './publisher-lists';
import type { WeekAggregate } from './week-review';
import type { WeekPair, WeekReview } from './week-review-artifact';

export type WeekTick = {
  week: number;
  label: string;
  state: 'both' | 'one' | 'none';
  title: string;
};

export type WeekDayLink = { day: string; label: string; href: string };

export type WeekRow = {
  handle: string;
  rank: string;
  value: string;
  held: boolean;
  // Where this medium can be read: the days of this week it was ranked on.
  days: WeekDayLink[];
};

export type WeekTopicBar = {
  label: string;
  count: string;
  // Percentage of the widest bar across both years, so the columns compare.
  width: number;
  handles: string[];
  held: boolean;
  // What the other year made of the same topic. Presence alone marks almost
  // every topic in a week, so the figure states the size of the difference.
  otherCount: string;
  comparison: string;
};

export type WeekColumn = {
  year: number;
  heading: string;
  subheading: string;
  rows: WeekRow[];
  topics: WeekTopicBar[];
  days: WeekDayLink[];
  // "70 articles analysés — Engagement total : 18 718", as the 2025 review put it.
  tally: string;
  headline?: WeekHeadlineView;
  absent?: string;
};

export type WeekHeadlineView = { quote: string; source: string; href: string };

export type WeekPanel = {
  week: number;
  label: string;
  // The fragment the week nav links to.
  anchor: string;
  columns: [WeekColumn, WeekColumn];
  summary: string;
  rowHeading: string;
  valueHeading: string;
};

// The 2025 review grouped its week nav into four seasons of thirteen weeks,
// labelled by emoji, with the turn of the year leaving week 1 in the winter.
export type WeekSeason = { label: string; weeks: WeekTick[] };

const SEASONS: { label: string; from: number; to: number }[] = [
  { label: '🌸', from: 2, to: 14 },
  { label: '☀️', from: 15, to: 27 },
  { label: '🍂', from: 28, to: 40 },
];

const seasonOf = (week: number): string =>
  SEASONS.find((season) => week >= season.from && week <= season.to)?.label ?? '❄️';

const seasonsOf = (weeks: WeekTick[]): WeekSeason[] =>
  ['❄️', '🌸', '☀️', '🍂'].map((label) => ({
    label,
    weeks: weeks.filter((tick) => seasonOf(tick.week) === label),
  }));

// The year's themes seen face to face: one row per theme, the two years
// reaching out from a shared centre on one scale. This is the figure that
// answers "what changed between the two years" in a single look, which no
// amount of per-week tables does.
export type ButterflySide = { count: string; width: number };

export type ButterflyRow = {
  label: string;
  left: ButterflySide;
  right: ButterflySide;
  total: number;
  // The lean, in words: the bars are a picture of it, never the only telling.
  lean: string;
};

export type WeekButterfly = {
  leftYear: string;
  rightYear: string;
  rows: ButterflyRow[];
  caption: string;
};

export type WeekReviewViewModel = {
  figureId: string;
  heading: string;
  note: string;
  years: [string, string];
  weeks: WeekTick[];
  seasons: WeekSeason[];
  butterfly: WeekButterfly;
  // Every week, rendered as its own section: the 2025 review was one long page
  // you scrolled and linked into, not one week shown at a time.
  sections: WeekPanel[];
  panels: WeekPanel[];
  selected: number;
  scrubberLabel: string;
};

// French thousands, fixed rather than Intl-at-render.
const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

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

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const dayLinkOf = (day: string, list: PublisherListId): WeekDayLink => {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getDay()] ?? '';
  // The default list is never named in an address, which is how every other
  // link on the site is built.
  const query = list === 'fr' ? '' : `?liste=${list}`;
  return { day, label: weekday, href: `${datedPath(day)}${query}` };
};

// Within a quarter of each other reads as the same amount of attention; past
// that the figure says how many times over.
const SAME_ATTENTION = 0.25;

const comparisonOf = (count: number, other: number, otherYear: number): string => {
  if (other === 0) return `absent en ${otherYear}`;
  const largest = Math.max(count, other);
  if (largest === 0 || Math.abs(count - other) / largest <= SAME_ATTENTION) {
    return `autant en ${otherYear}`;
  }
  const direction = other > count ? 'plus' : 'moins';
  const times = other > count ? other / count : count / other;
  const factor = times >= 2 ? `${Math.round(times)}× ` : 'un peu ';
  return `${factor}${direction} en ${otherYear}`;
};

// Five is what the 2025 review showed under "Thèmes dominants".
const DOMINANT_TOPICS = 5;

// How level a year's totals have to be to read as level. Far tighter than the
// quarter the per-week figure allows, because the two measure different things:
// a week's counts are small and noisy, where a year's totals are neither, and
// 45 138 against 58 608 is one of the year's real moves rather than a wobble.
const SAME_ATTENTION_OVER_A_YEAR = 0.05;

// The lean of one theme across the two years, said plainly: a multiple when one
// year doubled the other, a percentage when the gap is real but smaller.
export const leanOf = (
  left: number,
  right: number,
  leftYear: number,
  rightYear: number,
): string => {
  if (left === 0 && right === 0) return 'jamais abordé';
  if (right === 0) return `absent en ${rightYear}`;
  if (left === 0) return `absent en ${leftYear}`;

  const largest = Math.max(left, right);
  const smallest = Math.min(left, right);
  if ((largest - smallest) / largest <= SAME_ATTENTION_OVER_A_YEAR) {
    return 'autant les deux années';
  }

  const year = left > right ? leftYear : rightYear;
  const times = largest / smallest;
  if (times >= 2) return `${Math.round(times)}× plus en ${year}`;
  return `+${Math.round((largest - smallest) / smallest * 100)} % en ${year}`;
};

const butterflyOf = (
  weeks: WeekReviewList['weeks'],
  leftYear: number,
  rightYear: number,
): WeekButterfly => {
  // Summed over every week of the year, from the scores the route keeps for
  // every theme — not only the five each week shows.
  const totals = new Map<string, [number, number]>();
  for (const pair of weeks) {
    pair.years.forEach((year, side) => {
      for (const topic of year?.topics ?? []) {
        const [left, right] = totals.get(topic.topic) ?? [0, 0];
        totals.set(
          topic.topic,
          side === 0 ? [left + topic.engagement, right] : [left, right + topic.engagement],
        );
      }
    });
  }

  const widest = Math.max(0, ...[...totals.values()].flat());

  const rows = [...totals.entries()]
    .map(([label, [left, right]]) => ({
      label,
      left: { count: number(left), width: widest > 0 ? Math.round((left / widest) * 100) : 0 },
      right: { count: number(right), width: widest > 0 ? Math.round((right / widest) * 100) : 0 },
      total: left + right,
      lean: leanOf(left, right, leftYear, rightYear),
    }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

  return {
    leftYear: String(leftYear),
    rightYear: String(rightYear),
    rows,
    caption: `Engagement par thème sur l’année, ${leftYear} à gauche et ${rightYear} à droite, à la même échelle.`,
  };
};

const columnOf = (
  year: number,
  week: number,
  aggregate: WeekAggregate | undefined,
  held: Set<string>,
  topicsHeld: Set<string>,
  widest: number,
  list: PublisherListId,
  otherTopics: Map<string, number>,
  otherYear: number,
): WeekColumn => {
  if (!aggregate) {
    return {
      year,
      heading: `Semaine ${year}-S${String(week).padStart(2, '0')}`,
      subheading: '',
      rows: [],
      topics: [],
      days: [],
      tally: '',
      absent: `Rien de collecté pour cette semaine en ${year}.`,
    };
  }
  return {
    year,
    heading: `Semaine ${year}-S${String(aggregate.week).padStart(2, '0')}`,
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
      days: entry.days.map((day) => dayLinkOf(day, list)),
    })),
    tally: `${number(aggregate.articles)} ${plural(
      aggregate.articles,
      'article analysé',
      'articles analysés',
    )} — Engagement total : ${number(aggregate.engagement)}`,
    ...(aggregate.headline
      ? {
          headline: {
            quote: `« ${aggregate.headline.text} »`,
            source: `— ${aggregate.headline.handle}`,
            href: dayLinkOf(aggregate.headline.day, list).href,
          },
        }
      : {}),
    topics: aggregate.topics.slice(0, DOMINANT_TOPICS).map((topic) => {
      const other = otherTopics.get(topic.topic) ?? 0;
      return {
        label: topic.topic,
        count: number(topic.engagement),
        width: widest > 0 ? Math.round((topic.engagement / widest) * 100) : 0,
        handles: topic.handles,
        held: topicsHeld.has(topic.topic),
        otherCount: number(other),
        comparison: comparisonOf(topic.engagement, other, otherYear),
      };
    }),
    days: aggregate.dayList.map((day) => dayLinkOf(day, list)),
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
    // One scale across both years, so a bar in one column means the same thing
    // as a bar of that length in the other.
    const widest = Math.max(
      0,
      ...pair.years.flatMap((year) => (year?.topics ?? []).map((topic) => topic.engagement)),
    );
    const topicCounts = pair.years.map(
      (year) =>
        new Map(
          (year?.topics ?? []).map((topic) => [topic.topic, topic.engagement] as const),
        ),
    );
    const topicsHeld = new Set(
      [...(topicCounts[0]?.keys() ?? [])].filter((topic) => topicCounts[1]?.has(topic)),
    );
    return {
      week: pair.week,
      label: `Semaine ${pair.week}`,
      anchor: `semaine-${pair.week}`,
      columns: [
        columnOf(
          earlier,
          pair.week,
          pair.years[0],
          held,
          topicsHeld,
          widest,
          variant.list,
          topicCounts[1] ?? new Map(),
          later,
        ),
        columnOf(
          later,
          pair.week,
          pair.years[1],
          held,
          topicsHeld,
          widest,
          variant.list,
          topicCounts[0] ?? new Map(),
          earlier,
        ),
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
    seasons: seasonsOf(weeks),
    butterfly: butterflyOf(entry.weeks, earlier, later),
    sections: panels,
    panels,
    selected,
    scrubberLabel: 'Semaine',
  };
};
