import { datedPath } from './addresses';
import { avatarThumbnail, bskyPostUrl } from './bluesky-posts';
import { renderPostBody } from './clean-text';
import { picturesOnCard } from './post-illustrations';
import { deriveAuthorName } from './topic-publications-view-model';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import type { TwoPressesArtifact } from './two-presses-artifact';
import type { Grain, PressPeriod, PressSide } from './two-presses';
import { dateOfYmd } from './weeks';
import { periodKeyOf } from './timeline-address';
import { t, getLocale } from '@design-system/utils/i18n';
import { reviewLabelOf } from './publisher-lists';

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
  // How the address names this period: the Monday for a week, the month for
  // a month. Locale-free, so a link reads the same in either edition.
  key: string;
  label: string;
  // Percentage of the loudest week in the span, for the year strip.
  height: number;
  // Which press was relayed more that week, or undefined when neither was.
  leader?: 0 | 1;
  title: string;
  sides: PressSideView[];
  verdict: string;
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
  new Intl.NumberFormat(getLocale()).format(Math.round(value));

// Dates and numbers are the reader's edition's own: Intl knows the order,
// the month names and the thousands mark of each, so none is written here.
const monthName = (month: number): string =>
  new Intl.DateTimeFormat(getLocale(), { month: 'long', timeZone: 'UTC' }).format(
    Date.UTC(2026, month - 1, 1),
  );

const inWords = (ymd: string): string =>
  new Intl.DateTimeFormat(getLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dateOfYmd(ymd));

// A week is named by the Monday it starts on, a month by its own name.
const periodInWords = (period: PressPeriod): string =>
  period.grain === 'month'
    ? t('two-presses.period.month', { month: monthName(period.index), year: String(period.year) })
    : t('two-presses.period.week', { date: inWords(period.start) });

const sideView = (
  side: PressSide,
  label: string,
  loudest: number,
  illustrationsBase?: string,
): PressSideView => ({
  label,
  // What a side is read by is how far its articles travelled: the count of
  // articles is the same on both sides by construction.
  tally:
    side.articles_count === 0
      ? t('two-presses.tally.none')
      : t('two-presses.tally', { count: number(side.engagement) }),
  articles: side.articles.map((article, order) => {
    const href = bskyPostUrl(article.uri) ?? datedPath(article.day);
    const avatar = avatarThumbnail(article.avatar);
    return {
      handle: article.handle,
      quote: article.text,
      href,
      day: article.day,
      reposts: article.reposts,
      likes: article.likes,
      ...(avatar ? { avatar } : {}),
      card: {
        id: article.uri ?? `${article.handle}-${article.day}-${order}`,
        authorName: deriveAuthorName(article.handle),
        authorHandle: article.handle,
        ...(avatar ? { authorAvatarUrl: avatar } : {}),
        body: renderPostBody(article.text),
        publishedAt: dateOfYmd(article.day),
        dayOnly: true,
        metrics: { replies: 0, reposts: article.reposts, likes: article.likes },
        ...picturesOnCard(article.media, illustrationsBase),
        publicationUrl: href,
      },
    };
  }),
  width: loudest > 0 ? Math.round((side.engagement / loudest) * 100) : 0,
});

// One press or two: an edition with a single list has one side, and reading
// it as two compares it against an absent second.
const sidesOf = (
  period: PressPeriod,
  labels: string[],
  illustrationsBase?: string,
): PressSideView[] => {
  const loudest = Math.max(0, ...period.sides.map((side) => side.engagement));
  return period.sides.map((side, at) => sideView(side, labels[at] ?? '', loudest, illustrationsBase));
};

// Which world was relayed more, and by how much. A period where neither was
// collected says so rather than claiming a tie.
const verdictOf = (period: PressPeriod, labels: string[]): string => {
  // With one press there is nothing to weigh it against: what it collected
  // is the whole statement.
  if (period.sides.length < 2) {
    const alone = period.sides[0]?.engagement ?? 0;
    return alone === 0
      ? t('two-presses.verdict.none')
      : t('two-presses.tally', { count: number(alone) });
  }

  const [left, right] = [period.sides[0]!.engagement, period.sides[1]!.engagement];
  if (left === 0 && right === 0) return t('two-presses.verdict.none');
  if (right === 0) return t('two-presses.verdict.only', { press: labels[0] ?? '' });
  if (left === 0) return t('two-presses.verdict.only', { press: labels[1] ?? '' });

  const ahead = left > right ? 0 : 1;
  const [most, least] = left > right ? [left, right] : [right, left];
  const share = Math.round((most / least - 1) * 100);
  if (share < 5) return t('two-presses.verdict.even');
  return t('two-presses.verdict.ahead', { press: labels[ahead] ?? '', share: String(share) });
};

const grainLabel = (grain: Grain): string => t(`two-presses.grain.${grain}`);

const viewOf = (
  periods: PressPeriod[],
  grain: Grain,
  labels: string[],
  year?: number,
  illustrationsBase?: string,
): PressView => {
  const walked = year === undefined ? periods : periods.filter((period) => period.year === year);
  const totalOf = (period: PressPeriod): number =>
    period.sides.reduce((sum, side) => sum + side.engagement, 0);
  const loudest = Math.max(1, ...walked.map(totalOf));

  return {
    grain,
    label: grainLabel(grain),
    periods: walked.map((period) => {
      return {
        index: period.index,
        key: periodKeyOf(period),
        label: periodInWords(period),
        height: Math.round((totalOf(period) / loudest) * 100),
        ...(period.sides.length < 2 ||
        period.sides[0]!.engagement === period.sides[1]!.engagement
          ? {}
          : {
              leader: (period.sides[0]!.engagement > period.sides[1]!.engagement ? 0 : 1) as 0 | 1,
            }),
        title:
          `${periodInWords(period)} — ` +
          t('two-presses.tally', { count: number(totalOf(period)) }),
        sides: sidesOf(period, labels, illustrationsBase),
        verdict: verdictOf(period, labels),
      };
    }),
  };
};

const spanInWords = (span: { from: string; to: string }): string =>
  `${inWords(span.from)} – ${inWords(span.to)}`;

export type TwoPressesOptions = {
  // The year the review reads. Left out, every week collected is walked.
  year?: number;
  // Where our own copies of the pictures are served from, if anywhere.
  illustrationsBase?: string;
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
  { year, illustrationsBase }: TwoPressesOptions = {},
): TwoPressesViewModel => {
  // The site's name for each list, never the one the capture wrote down:
  // a review built months ago must not keep calling a list by a name the
  // site has stopped using.
  const labels = artifact.presses.map((press) => reviewLabelOf(press.list));

  return {
    heading: t(labels.length > 1 ? 'two-presses.heading' : 'two-presses.heading.one'),
    note: `${spanInWords(spanOf(artifact, year))}.\n${t('two-presses.note.quote')}`,
    views: [
      viewOf(artifact.weeks, 'week', labels, year, illustrationsBase),
      viewOf(artifact.months, 'month', labels, year, illustrationsBase),
    ],
  };
};
