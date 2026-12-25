// Serves the week review to the page that renders it.
//
// One route for one asset, like comparaison and constellation: the weeks are
// paired across both years and every list is in the same file, so the route
// carries no parameters.

import { readWeekReview } from '../../utils/year-review-bundle';

export default defineEventHandler(async (event) => {
  const review = await readWeekReview();
  if (!review) {
    throw createError({ statusCode: 404, statusMessage: 'Week review missing' });
  }

  const closed = review.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return review;
});
