import { localeForList } from '@revue-de-presse/addresses';
import { parseReviewPath } from './review-path';

/**
 * What stays one page while a reader moves inside it: a year of an edition.
 * Undefined for a path that is no view of a review.
 */
export const reviewPageKey = (path: string): string | undefined => {
  const read = parseReviewPath(path);

  return read === undefined ? undefined : `${localeForList(read.list)}-${read.year}`;
};
