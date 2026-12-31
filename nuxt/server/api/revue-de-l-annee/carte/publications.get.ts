// Serves every publication behind one subject of the map, or behind the
// subjects one family gathers, for one list.
//
// What a reader opened and no more, because the whole file is seven megabytes.

import { publisherListFromQuery } from '../../../../utils/publisher-lists';
import {
  publicationsOfRegion,
  publicationsOfRegions,
} from '../../../../utils/topic-publications-view-model';
import { readTopicPublications } from '../../../utils/year-review-bundle';

// Several times what the busiest map draws.
const MOST_SUBJECTS = 300;

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const named = String(query.sujets ?? '')
    .split(',', MOST_SUBJECTS + 1)
    .filter((part) => part !== '');
  if (named.length > MOST_SUBJECTS) {
    throw createError({ statusCode: 400, statusMessage: 'Too many subjects' });
  }
  const family = [...new Set(named.map(Number))];
  const region = Number(query.sujet);
  const asked = family.length > 0 ? family : [region];
  if (asked.some((subject) => !Number.isInteger(subject) || subject < 0)) {
    throw createError({ statusCode: 400, statusMessage: 'Subject expected' });
  }

  const artifact = await readTopicPublications();
  if (!artifact) {
    throw createError({ statusCode: 404, statusMessage: 'Topic publications missing' });
  }

  const list = publisherListFromQuery(query.liste);
  const posts =
    family.length > 0
      ? publicationsOfRegions(artifact, list, family)
      : publicationsOfRegion(artifact, list, region);

  const closed = artifact.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return { years: artifact.years, subjects: asked, posts };
});
