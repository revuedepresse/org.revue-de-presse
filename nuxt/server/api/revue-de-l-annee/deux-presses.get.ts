// Serves the year read by two presses that share no outlet: the established
// titles against the independent and cooperative ones, week by week.

import { readTwoPresses } from '../../utils/year-review-bundle';

export default defineEventHandler(async (event) => {
  const presses = await readTwoPresses();
  if (!presses) {
    throw createError({ statusCode: 404, statusMessage: 'Two presses missing' });
  }

  // The newest week is still gathering until its year has closed.
  const closed = Number(presses.span.to.slice(0, 4)) < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return presses;
});
