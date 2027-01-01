// The review exists in two editions. The US list is not a filter of the
// French review but a review of its own, so a reader crosses between them by
// the edition switch the rest of the site uses, and each review's chooser
// offers only the lists of its own edition.

import { listsForLocale, localeForList, type Locale } from '@revue-de-presse/addresses';
import type { PublisherListId } from './publisher-lists';
import { isYearReviewAvailable } from './year-reviews';
import { counterpartKeyword } from './keyword-counterparts';
import { reviewAddressPath, type ReviewAddress } from './review-path';

/**
 * The lists this review lets a reader choose between: those of its own
 * edition, and none at all when the edition has a single list, since a
 * chooser of one offers no choice.
 */
export const listsOfferedOnReview = (list: PublisherListId): PublisherListId[] => {
  const siblings = listsForLocale(localeForList(list)).map((entry) => entry.id);
  return siblings.length > 1 ? siblings : [];
};

/**
 * The same year in the other edition, when that edition reviews it. Undefined
 * otherwise: a link to a review that was never built is a link to a 404.
 *
 * The tab, the period and the map's arrangement travel with the reader, where
 * both editions have them. A keyword travels when the other edition follows it too, under
 * that edition's word for it. Outlets and investors stay behind.
 */
export const otherEditionReview = (
  { year, list, tab, grain, period, arrangement, opened }: ReviewAddress,
): { href: string; locale: Locale } | undefined => {
  const here = localeForList(list);
  const there: Locale = here === 'fr-FR' ? 'en-US' : 'fr-FR';
  const theirs = listsForLocale(there)[0]?.id;
  if (theirs === undefined) return undefined;
  if (!isYearReviewAvailable(year, theirs)) return undefined;

  const word = opened?.kind === 'sujet' ? counterpartKeyword(opened.name, there) : undefined;
  const address: ReviewAddress = { year, list: theirs, tab, grain, period, arrangement };
  if (word !== undefined) address.opened = { kind: 'sujet', name: word };

  return { href: reviewAddressPath(address), locale: there };
};
