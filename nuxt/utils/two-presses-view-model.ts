import { datedPath } from './addresses';
import { bskyPostUrl } from './bluesky-posts';
import { renderPostBody } from './clean-text';
import { deriveAuthorName } from './topic-publications-view-model';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import type { TwoPressesArtifact } from './two-presses-artifact';
import type { Grain, PressPeriod, PressSide } from './two-presses';
import { dateOfYmd } from './weeks';

export type PressArticleView = {
  handle: string;
  quote: string;
  href: string;
  day: string;
  avatar?: string;
  reposts: number;
  likes: number;
  // The same card the daily review and the subjects tab read a publication
  // on, so one publication looks the same wherever the review shows it.
  card: BlueskyPost;
};

export type PressSideView = {
  label: string;
  tally: string;
  articles: PressArticleView[];
  // Percentage of the louder side, so the two share one scale.
  width: number;
};

export type PressPeriodView = {
  index: number;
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

// One entry per grain, so the page offers the choice without knowing what the
// grains are.
export type PressView = {
  grain: Grain;
  label: string;
  periods: PressPeriodView[];
};

export type TwoPressesViewModel = {
  heading: string;
  note: string;
  views: PressView[];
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

// A week is named by the Monday it starts on, a month by its own name.
const periodInWords = (period: PressPeriod): string =>
  period.grain === 'month'
    ? `${MONTHS[period.index - 1]} ${period.year}`
    : `semaine du ${inWords(period.start)}`;

const sideView = (side: PressSide, label: string, loudest: number): PressSideView => ({
  label,
  // What a side is read by is how far its articles travelled: the count of
  // articles is the same on both sides by construction.
  tally: side.articles_count === 0 ? 'rien de collecté' : `${number(side.engagement)} relais`,
  articles: side.articles.map((article, order) => {
    const href = bskyPostUrl(article.uri) ?? datedPath(article.day);
    return {
      handle: article.handle,
      quote: article.text,
      href,
      day: article.day,
      reposts: article.reposts,
      likes: article.likes,
      ...(article.avatar ? { avatar: article.avatar } : {}),
      card: {
        id: article.uri ?? `${article.handle}-${article.day}-${order}`,
        authorName: deriveAuthorName(article.handle),
        authorHandle: article.handle,
        ...(article.avatar ? { authorAvatarUrl: article.avatar } : {}),
        body: renderPostBody(article.text),
        publishedAt: dateOfYmd(article.day),
        dayOnly: true,
        metrics: { replies: 0, reposts: article.reposts, likes: article.likes },
        hasMedia: false,
        publicationUrl: href,
      },
    };
  }),
  width: loudest > 0 ? Math.round((side.engagement / loudest) * 100) : 0,
});

const sidesOf = (
  period: PressPeriod,
  labels: [string, string],
): [PressSideView, PressSideView] => {
  const loudest = Math.max(period.sides[0].engagement, period.sides[1].engagement);
  return [
    sideView(period.sides[0], labels[0], loudest),
    sideView(period.sides[1], labels[1], loudest),
  ];
};

// Which world was relayed more, and by how much. A period where neither was
// collected says so rather than claiming a tie.
const verdictOf = (period: PressPeriod, labels: [string, string]): string => {
  const [left, right] = [period.sides[0].engagement, period.sides[1].engagement];
  if (left === 0 && right === 0) return 'rien de collecté';
  if (right === 0) return `${labels[0]} seule`;
  if (left === 0) return `${labels[1]} seule`;

  const ahead = left > right ? 0 : 1;
  const [most, least] = left > right ? [left, right] : [right, left];
  const share = Math.round((most / least - 1) * 100);
  if (share < 5) return 'relayées à parts égales';
  return `${labels[ahead]}, +${share} % de relais`;
};

const GRAIN_LABELS: Record<Grain, string> = { week: 'Semaine', month: 'Mois' };

const viewOf = (
  periods: PressPeriod[],
  grain: Grain,
  labels: [string, string],
  year?: number,
): PressView => {
  // The echo looks a year back, so it is read from everything collected while
  // the strip walks the year on show alone.
  const byKey = new Map(periods.map((period) => [`${period.year}-${period.index}`, period]));
  const walked = year === undefined ? periods : periods.filter((period) => period.year === year);
  const totalOf = (period: PressPeriod): number =>
    period.sides[0].engagement + period.sides[1].engagement;
  const loudest = Math.max(1, ...walked.map(totalOf));

  return {
    grain,
    label: GRAIN_LABELS[grain],
    periods: walked.map((period) => {
      // The same week, or the same month, a year earlier: the only
      // like-for-like comparison the calendar offers.
      const echo = byKey.get(`${period.year - 1}-${period.index}`);
      return {
        index: period.index,
        label: periodInWords(period),
        height: Math.round((totalOf(period) / loudest) * 100),
        ...(period.sides[0].engagement === period.sides[1].engagement
          ? {}
          : {
              leader: (period.sides[0].engagement > period.sides[1].engagement ? 0 : 1) as 0 | 1,
            }),
        title: `${periodInWords(period)} — ${number(totalOf(period))} relais`,
        sides: sidesOf(period, labels),
        verdict: verdictOf(period, labels),
        ...(echo
          ? {
              echo: {
                label:
                  grain === 'month'
                    ? `le même mois en ${echo.year}`
                    : `la même semaine en ${echo.year}`,
                sides: sidesOf(echo, labels),
              },
            }
          : {}),
      };
    }),
  };
};

const spanInWords = (span: { from: string; to: string }): string =>
  `${inWords(span.from)} – ${inWords(span.to)}`;

export type TwoPressesOptions = {
  // The year the review reads. Left out, every week collected is walked.
  year?: number;
};

const spanOf = (
  artifact: TwoPressesArtifact,
  year: number | undefined,
): { from: string; to: string } => {
  if (year === undefined) return artifact.span;
  const kept = artifact.weeks.filter((week) => week.year === year);
  const first = kept[0]?.start;
  const last = kept[kept.length - 1]?.start;
  if (first === undefined || last === undefined) return artifact.span;
  return { from: first, to: artifact.span.to.startsWith(String(year)) ? artifact.span.to : last };
};

export const twoPressesViewModel = (
  artifact: TwoPressesArtifact,
  { year }: TwoPressesOptions = {},
): TwoPressesViewModel => {
  const labels: [string, string] = [
    artifact.presses[0]?.label ?? 'Presse établie',
    artifact.presses[1]?.label ?? 'Presse indépendante',
  ];

  return {
    heading: 'Deux presses, côte à côte',
    note:
      `${spanInWords(spanOf(artifact, year))}. Deux listes qui ne partagent aucun titre. ` +
      'Chaque citation renvoie au message d’origine.',
    views: [
      viewOf(artifact.weeks, 'week', labels, year),
      viewOf(artifact.months, 'month', labels, year),
    ],
  };
};
