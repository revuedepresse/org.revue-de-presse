// Serves a year-review bundle to the page that renders it.
//
// The page cannot read the file itself: a public asset is not fetchable over
// the prerenderer's internal HTTP, which answers 404 for it, and a component
// cannot reach into server storage. This route reads the asset exactly as the
// Markdown middleware does, so both representations are fed from one file by
// one mechanism rather than two that can disagree.

import { isYearReviewAvailable } from '../../../../utils/year-reviews';
import { publisherListFromQuery } from '../../../../utils/publisher-lists';
import { readYearReviewBundle } from '../../../utils/year-review-bundle';

export default defineEventHandler(async (event) => {
  const year = Number(getRouterParam(event, 'year'));
  const list = publisherListFromQuery(getRouterParam(event, 'list'));

  if (!Number.isInteger(year) || !isYearReviewAvailable(year, list)) {
    throw createError({ statusCode: 404, statusMessage: 'No such year review' });
  }

  const bundle = await readYearReviewBundle({ year, list });
  if (!bundle) {
    throw createError({ statusCode: 404, statusMessage: 'Year review bundle missing' });
  }

  // A closed year cannot change; an open one changes once a day.
  const closed = year < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return bundle;
});
