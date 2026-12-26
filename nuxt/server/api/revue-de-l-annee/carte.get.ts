// Serves the map of subjects for one publisher list: the regions the year's
// articles fall into, where the projection placed them, and what each year gave
// each region.

import { publisherListFromQuery } from '../../../utils/publisher-lists';
import { readTopicMap } from '../../utils/year-review-bundle';
import { asRead } from '../../../utils/topic-map-as-read';

export default defineEventHandler(async (event) => {
  const topics = await readTopicMap();
  if (!topics) {
    throw createError({ statusCode: 404, statusMessage: 'Topic map missing' });
  }

  const list = publisherListFromQuery(getQuery(event).liste);
  const chosen = topics.lists.find((entry) => entry.list === list) ?? topics.lists[0];

  const closed = topics.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  // Served as the page reads it: the terms it was clustered on, the entities
  // it named and a headline per year are not rendered anywhere.
  return {
    years: topics.years,
    lists: chosen ? [{ list: chosen.list, map: asRead(chosen.map) }] : [],
  };
});
