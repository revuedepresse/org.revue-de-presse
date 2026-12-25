// Serves the constellation to the pages that render it.
//
// One route for one asset, like comparaison: the layout spans every list and
// both years, so the route carries no parameters and the page picks its own
// list out of what comes back.

import { readConstellation } from '../../utils/year-review-bundle';

export default defineEventHandler(async (event) => {
  const constellation = await readConstellation();
  if (!constellation) {
    throw createError({ statusCode: 404, statusMessage: 'Constellation missing' });
  }

  // Same rule as the grid: it changes while its later year is open, and never
  // once that year has closed.
  const closed = constellation.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return constellation;
});
