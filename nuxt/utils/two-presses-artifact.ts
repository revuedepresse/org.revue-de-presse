import { bskyPostUrl } from './bluesky-posts';
import type { PublisherListId } from './publisher-lists';
import { periodKeyOf } from './timeline-address';
import type { PublicationRecord } from './topic-publications';
import { twoPressesOf, type PressDay, type PressPeriod } from './two-presses';

// The two lists share no outlet: one is the established press, the other the
// independent and cooperative press. That is the comparison this artifact is
// for, so the lists are named here rather than guessed at by the page.
export const ESTABLISHED: PublisherListId = 'presse-francaise';
export const COOPERATIVE: PublisherListId = 'medias-societaires-coop-medias';

export type TwoPressesArtifact = {
  // Every week the collection covers, oldest first.
  span: { from: string; to: string };
  presses: { list: PublisherListId; label: string }[];
  weeks: PressPeriod[];
  months: PressPeriod[];
};

export type TwoPressesArtifactInput = {
  established: PressDay[];
  cooperative: PressDay[];
};

// An edition that reads a single list: one press, one column, no comparison.
export type PressesArtifactInput = { presses: { list: PublisherListId; days: PressDay[] }[] };

export const buildTwoPresses = (
  input: TwoPressesArtifactInput | PressesArtifactInput,
): TwoPressesArtifact => {
  const given =
    'presses' in input
      ? input
      : {
          presses: [
            { list: ESTABLISHED, days: input.established },
            { list: COOPERATIVE, days: input.cooperative },
          ],
        };
  const sides = { sides: given.presses.map((press) => press.days) };
  const weeks = twoPressesOf(sides, 'week');
  const months = twoPressesOf(sides, 'month');

  return {
    span: {
      from: weeks[0]?.start ?? '',
      to: weeks[weeks.length - 1]?.start ?? '',
    },
    // The label is the list's, read from the site's own table on the page:
    // storing one here would freeze a name in the artifact's language.
    presses: given.presses.map((press) => ({ list: press.list, label: press.list })),
    // The echo — the same ISO week a year earlier — is not stored: it is one
    // of these weeks, and the view model finds it by (year - 1, week). Storing
    // it would write 43 of the 95 weeks twice.
    weeks,
    months,
  };
};

// The snapshots record no picture: the map's publications, which hold every
// article shown here, do.
export const withPictures = (
  artifact: TwoPressesArtifact,
  publications: Pick<PublicationRecord, 'url' | 'media'>[],
): TwoPressesArtifact => {
  const recorded = new Map(publications.map(({ url, media }) => [url, media]));
  const mediaAt = (url: string | undefined) => (url === undefined ? undefined : recorded.get(url));
  const pictured = (periods: PressPeriod[]): PressPeriod[] =>
    periods.map((period) => ({
      ...period,
      sides: period.sides.map((side) => ({
        ...side,
        articles: side.articles.map(({ media: _, ...article }) => {
          const media = mediaAt(bskyPostUrl(article.uri));
          return media === undefined ? article : { ...article, media };
        }),
      })),
    }));

  return { ...artifact, weeks: pictured(artifact.weeks), months: pictured(artifact.months) };
};

// A period is named by its grain, its year and its number: the three that
// identify it in the file and in the address.
export const periodKey = (period: PressPeriod): string =>
  `${period.grain}-${period.year}-${period.index}`;

const withoutQuotes = (period: PressPeriod): PressPeriod => ({
  ...period,
  sides: period.sides.map((side) => ({ ...side, articles: [] })),
});

// The whole year's quotes weigh 440 KB and a reader is looking at one week.
// This keeps every period's figures — the bars, the counts, the span the
// scrubber runs over — and the quotes of the periods named, so the page can
// be served with what it shows and fetch the rest once it is on screen.
export const quotedPeriods = (
  artifact: TwoPressesArtifact,
  keep: string[],
): TwoPressesArtifact => {
  const asked = new Set(keep);
  const pare = (periods: PressPeriod[]): PressPeriod[] =>
    periods.map((period) => (asked.has(periodKey(period)) ? period : withoutQuotes(period)));

  return { ...artifact, weeks: pare(artifact.weeks), months: pare(artifact.months) };
};

// What a reader sees first: the period the address names, or the first of
// the year being read, or the oldest of the record when no year is named —
// the one it echoes a year earlier, and the same for months, since the grain
// is one switch away.
export const openingPeriods = (
  artifact: TwoPressesArtifact,
  year?: number,
  key?: string,
): string[] => {
  const opening = (periods: PressPeriod[]): string[] => {
    const walked = year === undefined ? periods : periods.filter((period) => period.year === year);
    const first = walked.find((period) => periodKeyOf(period) === key) ?? walked[0];
    if (!first) return [];
    return [periodKey(first), `${first.grain}-${first.year - 1}-${first.index}`];
  };

  return [...opening(artifact.weeks), ...opening(artifact.months)];
};
