// Serves the year's themes for one publisher list: what each year gave each
// theme, and the article each year relayed most on it.

import { publisherListFromQuery } from '../../../utils/publisher-lists';
import { readYearThemes } from '../../utils/year-review-bundle';

export default defineEventHandler(async (event) => {
  const themes = await readYearThemes();
  if (!themes) {
    throw createError({ statusCode: 404, statusMessage: 'Year themes missing' });
  }

  const list = publisherListFromQuery(getQuery(event).liste);
  // As with the map: another list's themes under this list's name would be
  // read as this list's.
  const chosen = themes.lists.find((entry) => entry.list === list);

  const closed = themes.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return { years: themes.years, lists: chosen ? [chosen] : [] };
});
