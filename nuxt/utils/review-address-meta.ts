import { t } from '@design-system/utils/i18n';
import { localeForList } from '@revue-de-presse/addresses';
import {
  yearReviewDescriptionFor,
  yearReviewListLabel,
  yearReviewTitleFor,
} from './page-meta-text';
import { holderNameOf } from './holder-names';
import { excerptOf } from './leading-publication';
import type { PublicationRecord } from './topic-publications';
import type { Opened, Period, ReviewAddress } from './review-addresses';

const dayInWords = (ymd: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${ymd}T12:00:00Z`));

const monthInWords = (ym: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${ym}-01T12:00:00Z`),
  );

const LEAD_OF_KIND: Record<Opened['kind'], string> = {
  sujet: 'subject',
  presse: 'outlet',
  detenteur: 'holder',
};

const NAMED_AS: Record<Opened['kind'], string> = {
  sujet: 'word',
  presse: 'press',
  detenteur: 'holder',
};

// The tab that opens a keyword's publications describes the publications,
// not the drawing: the same keyword on the map and in the feed are two
// addresses, and a crawler told they are the same keeps one.
const partOf = (address: ReviewAddress, opened: Opened): string =>
  opened.kind === 'sujet' && address.tab === 'sujets' ? 'topic' : LEAD_OF_KIND[opened.kind];

const periodWords = (
  period: Period,
  locale: string,
): { part: string; values: Record<string, string> } =>
  period.grain === 'mois'
    ? {
        part: 'month',
        values: {
          month: monthInWords(period.key, locale),
          year: period.key.slice(0, 4),
        },
      }
    : { part: 'week', values: { date: dayInWords(period.key, locale) } };

/** What an advertised address is about, or nothing when it is the review. */
const subjectOf = (
  address: ReviewAddress,
  locale: string,
): { part: string; values: Record<string, string> } | undefined => {
  if (address.opened !== undefined) {
    const { kind, name } = address.opened;
    return {
      part: partOf(address, address.opened),
      // An investor is addressed by id and read by name.
      values: { [NAMED_AS[kind]]: kind === 'detenteur' ? holderNameOf(name) : name },
    };
  }
  if (address.period !== undefined) return periodWords(address.period, locale);

  return undefined;
};

/**
 * The title of one view of the review: what it is about, then the review it
 * belongs to. A result that runs out of width drops the tail, and the tail is
 * what every other address repeats.
 */
export const reviewAddressTitle = (
  address: ReviewAddress,
  led?: PublicationRecord,
): string => {
  const variant = { year: address.year, list: address.list };
  const locale = localeForList(address.list);
  const base = yearReviewTitleFor(variant);
  const about = subjectOf(address, locale);
  const said = led === undefined ? undefined : excerptOf(led);
  if (about === undefined) return said === undefined ? base : `${said} — ${base}`;

  const lead = t(`year-review.meta.lead.${about.part}`, about.values, locale);

  // The publication's own words first, the view it was read in after: a
  // result cut for width keeps what tells this address apart from every
  // other address of the same review.
  return said === undefined ? `${lead} — ${base}` : `${said} — ${lead} — ${base}`;
};

export const reviewAddressDescription = (
  address: ReviewAddress,
  led?: PublicationRecord,
): string => {
  const variant = { year: address.year, list: address.list };
  const locale = localeForList(address.list);
  const about = subjectOf(address, locale);
  const said = led === undefined ? undefined : excerptOf(led);
  const withWords = (sentence: string): string =>
    said === undefined ? sentence : `${sentence} ${said}`;
  if (about === undefined) return withWords(yearReviewDescriptionFor(variant));

  return withWords(
    t(
    `year-review.meta.description.${about.part}`,
    {
      ...about.values,
      year: String(address.year),
        list: yearReviewListLabel(variant),
      },
      locale,
    ),
  );
};
