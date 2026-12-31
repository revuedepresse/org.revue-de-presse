// Serves the comparison grid to the pages that render it.
//
// One route for one asset: the grid spans every list and every ranking, so it
// carries no parameters and every year-review page asks for the same URL. The
// page marks its own cell client-side, which is a property of the page rather
// than of the data.
//
// A single segment, so it cannot be confused with /[year]/[list], which needs
// two.

import { readComparisonGrid } from '../../utils/year-review-bundle';

export default defineEventHandler(async (event) => {
  const grid = await readComparisonGrid();
  if (!grid) {
    throw createError({ statusCode: 404, statusMessage: 'Comparison grid missing' });
  }

  // The grid changes when the later of its two years does, which is once a day
  // while that year is open and never once it has closed.
  const closed = grid.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return grid;
});
