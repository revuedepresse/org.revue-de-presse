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
import { holdForTheBuild } from '../../utils/review-hold';

export default defineEventHandler(async (event) => {
  const grid = await readComparisonGrid();
  if (!grid) {
    throw createError({ statusCode: 404, statusMessage: 'Comparison grid missing' });
  }

  holdForTheBuild(event);

  return grid;
});
