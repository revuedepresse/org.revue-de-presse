// Which list a review page reads, from its own address first.

import { localeForList } from '@revue-de-presse/addresses';
import { parseReviewPath } from './review-path';
import { publisherListFromQuery, type PublisherListId } from './publisher-lists';
import { listsOfferedOnReview } from './year-review-editions';

/**
 * The list the review at this path reads. The path wins where it names one,
 * and so does its edition: a query naming another edition's list is a
 * contradiction, and the address is what the reader is looking at.
 */
export const listOfReviewAt = (
  path: string,
  liste: unknown,
): PublisherListId => {
  const read = parseReviewPath(path.replace(/\.md$/, ''));
  const asked = publisherListFromQuery(liste);
  if (read === undefined) return asked;
  // An absent query is not a choice: publisherListFromQuery answers with the
  // default list, which would override the address with the French one.
  if (typeof liste !== 'string' || liste === '') return read.list;

  const offered = listsOfferedOnReview(read.list);
  if (offered.length === 0) return read.list;
  if (localeForList(asked) !== localeForList(read.list)) return read.list;

  return offered.includes(asked) ? asked : read.list;
};
