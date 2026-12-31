// Serves the map of subjects for one publisher list: the regions the year's
// articles fall into, where the projection placed them, and what each year gave
// each region.

import { publisherListFromQuery } from '../../../utils/publisher-lists';
import { readTopicMap, readTopicPublications } from '../../utils/year-review-bundle';
import { asRead } from '../../../utils/topic-map-as-read';
import { carriersPerRegion } from '../../../utils/topic-map-carriers';
import {
  articlesInAll,
  articlesPerRegion,
  outletsPerRegion,
  type OutletCount,
  type RegionCount,
} from '../../../utils/topic-map-counts';

// Counting walks every post of every region and the record is the same file
// on every request: once per list.
const counted = new Map<
  string,
  { counts: Map<number, RegionCount>; outlets: Map<number, OutletCount[]>; ground: number }
>();

export default defineEventHandler(async (event) => {
  const topics = await readTopicMap();
  if (!topics) {
    throw createError({ statusCode: 404, statusMessage: 'Topic map missing' });
  }

  const list = publisherListFromQuery(getQuery(event).liste);
  // No fallback to another list: a reader shown the French subjects under
  // the name of the list they chose is misinformed, where an empty map says
  // plainly that this list has none.
  const chosen = topics.lists.find((entry) => entry.list === list);

  // Breadth is counted here rather than written by the generator: the map
  // artifact predates the measure, and the publications record it is counted
  // from is the same one the page lists under a keyword.
  const publications = await readTopicPublications();
  const carriers = publications ? carriersPerRegion(publications, list) : undefined;

  const closed = topics.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  // Served as the page reads it: the terms it was clustered on, the entities
  // it named and a headline per year are not rendered anywhere.
  if (!chosen) return { years: topics.years, lists: [] };

  const read = asRead(chosen.map);

  // Counted from the publications the page lists, by the matcher that lists
  // them, rather than taken from the clustering that gathered them.
  const already = counted.get(chosen.list);
  const said =
    already ??
    (publications
      ? {
          counts: articlesPerRegion(publications, chosen.list, read.regions),
          outlets: outletsPerRegion(publications, chosen.list, read.regions),
          ground: articlesInAll(publications, chosen.list, read.regions),
        }
      : undefined);
  if (said && !already) counted.set(chosen.list, said);
  const counts = said?.counts;
  const boards = said?.outlets;

  const regions = read.regions.map((region) => {
    const carried = carriers?.get(region.id);
    const held = counts?.get(region.id);
    const board = boards?.get(region.id);
    return {
      ...region,
      ...(carried === undefined ? {} : { carriers: carried }),
      ...(held === undefined ? {} : { articles: held.articles, years: held.years }),
      ...(board === undefined ? {} : { outlets: board }),
    };
  });

  const ground = said?.ground ?? read.articles;

  return {
    years: topics.years,
    lists: [{ list: chosen.list, map: { ...read, articles: ground, regions } }],
  };
});
