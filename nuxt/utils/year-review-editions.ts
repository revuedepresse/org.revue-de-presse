// The review exists in two editions. The US list is not a filter of the
// French review but a review of its own, so a reader crosses between them by
// the edition switch the rest of the site uses, and each review's chooser
// offers only the lists of its own edition.

import { listsForLocale, localeForList, type Locale } from '@revue-de-presse/addresses';
import type { PublisherListId } from './publisher-lists';
import { yearReviewHtmlPathFor } from './addresses';
import { isYearReviewAvailable } from './year-reviews';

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
 */
export const otherEditionReview = (
  year: number,
  list: PublisherListId,
): { href: string; locale: Locale } | undefined => {
  const here = localeForList(list);
  const there: Locale = here === 'fr-FR' ? 'en-US' : 'fr-FR';
  const theirs = listsForLocale(there)[0]?.id;
  if (theirs === undefined) return undefined;
  if (!isYearReviewAvailable(year, theirs)) return undefined;

  return { href: yearReviewHtmlPathFor({ year, list: theirs }), locale: there };
};
