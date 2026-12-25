import { datedPath } from './addresses';
import type { TwoPressesArtifact } from './two-presses-artifact';
import type { PressSide, PressWeek } from './two-presses';
import { dateOfYmd } from './weeks';

export type PressArticleView = {
  handle: string;
  quote: string;
  href: string;
  day: string;
};

export type PressSideView = {
  label: string;
  tally: string;
  articles: PressArticleView[];
  // Percentage of the louder side, so the two share one scale.
  width: number;
};

export type PressWeekView = {
  week: number;
  label: string;
  // Percentage of the loudest week in the span, for the year strip.
  height: number;
  // Which press was relayed more that week, or undefined when neither was.
  leader?: 0 | 1;
  title: string;
  sides: [PressSideView, PressSideView];
  verdict: string;
  echo?: { label: string; sides: [PressSideView, PressSideView] };
};

export type TwoPressesViewModel = {
  heading: string;
  note: string;
  weeks: PressWeekView[];
};

const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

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

const inWords = (ymd: string): string => {
  const date = dateOfYmd(ymd);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

const sideView = (side: PressSide, label: string, loudest: number): PressSideView => ({
  label,
  tally:
    side.articles_count === 0
      ? 'rien de collecté'
      : `${number(side.articles_count)} articles, ${number(side.engagement)} relais`,
  articles: side.articles.map((article) => ({
    handle: article.handle,
    quote: article.text,
    href: datedPath(article.day),
    day: article.day,
  })),
  width: loudest > 0 ? Math.round((side.engagement / loudest) * 100) : 0,
});

const sidesOf = (
  week: PressWeek,
  labels: [string, string],
): [PressSideView, PressSideView] => {
  const loudest = Math.max(week.sides[0].engagement, week.sides[1].engagement);
  return [
    sideView(week.sides[0], labels[0], loudest),
    sideView(week.sides[1], labels[1], loudest),
  ];
};

// Which world was relayed more, and by how much. A week where neither was
// collected says so rather than claiming a tie.
const verdictOf = (week: PressWeek, labels: [string, string]): string => {
  const [left, right] = [week.sides[0].engagement, week.sides[1].engagement];
  if (left === 0 && right === 0) return 'rien de collecté cette semaine';
  if (right === 0) return `${labels[0]} seule`;
  if (left === 0) return `${labels[1]} seule`;

  const ahead = left > right ? 0 : 1;
  const [most, least] = left > right ? [left, right] : [right, left];
  const share = Math.round((most / least - 1) * 100);
  if (share < 5) return 'relayées à parts égales';
  return `${labels[ahead]}, +${share} % de relais`;
};

const spanInWords = (span: { from: string; to: string }): string =>
  `${inWords(span.from)} – ${inWords(span.to)}`;

export const twoPressesViewModel = (artifact: TwoPressesArtifact): TwoPressesViewModel => {
  const labels: [string, string] = [
    artifact.presses[0]?.label ?? 'Presse établie',
    artifact.presses[1]?.label ?? 'Presse indépendante',
  ];

  const byKey = new Map(artifact.weeks.map((week) => [`${week.year}-${week.week}`, week]));

  const totalOf = (week: { sides: readonly [PressSide, PressSide] } | PressWeek): number =>
    week.sides[0].engagement + week.sides[1].engagement;
  const loudest = Math.max(1, ...artifact.weeks.map(totalOf));

  return {
    heading: 'Deux presses, semaine par semaine',
    note:
      `${spanInWords(artifact.span)}. Deux listes qui ne partagent aucun titre. ` +
      'Chaque article renvoie au jour où il a paru.',
    weeks: artifact.weeks.map((week) => {
      const echo = byKey.get(`${week.year - 1}-${week.week}`);
      return {
        week: week.week,
        label: `semaine du ${inWords(week.monday)}`,
        height: Math.round((totalOf(week) / loudest) * 100),
        ...(week.sides[0].engagement === week.sides[1].engagement
          ? {}
          : { leader: (week.sides[0].engagement > week.sides[1].engagement ? 0 : 1) as 0 | 1 }),
        title: `semaine du ${inWords(week.monday)} — ${number(totalOf(week))} relais`,
        sides: sidesOf(week, labels),
        verdict: verdictOf(week, labels),
        ...(echo
          ? {
              echo: {
                label: `la même semaine en ${dateOfYmd(echo.monday).getFullYear()}`,
                sides: sidesOf(echo, labels),
              },
            }
          : {}),
      };
    }),
  };
};
