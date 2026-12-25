// Serves the week review to the page that renders it, for one publisher list.

import { publisherListFromQuery } from '../../../utils/publisher-lists';
import { readWeekReview } from '../../utils/year-review-bundle';
import { trimmedForList } from './semaines-payload';

export default defineEventHandler(async (event) => {
  const review = await readWeekReview();
  if (!review) {
    throw createError({ statusCode: 404, statusMessage: 'Week review missing' });
  }

  const closed = review.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return trimmedForList(review, publisherListFromQuery(getQuery(event).liste));
});
