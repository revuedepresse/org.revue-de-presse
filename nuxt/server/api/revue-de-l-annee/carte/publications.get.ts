// Serves every publication behind one subject of the map, or behind the
// subjects one family gathers, for one list.
//
// What a reader opened and no more, because the whole file is seven megabytes.
//
// A request is bounded three ways. It names at most MAX_SUBJECTS_PER_REQUEST
// subjects — the widest reading the map offers today gathers 34, one outlet's
// ties — each must be a non-negative integer, and an id the map does not hold
// gathers nothing. The answer carries at most MAX_POSTS_PER_ANSWER posts,
// the most travelled first.

import { publisherListFromQuery } from '../../../../utils/publisher-lists';
import {
  publicationsOfRegion,
  publicationsOfRegions,
} from '../../../../utils/topic-publications-view-model';
import { readTopicPublications } from '../../../utils/year-review-bundle';

export const MAX_SUBJECTS_PER_REQUEST = 40;
export const MAX_POSTS_PER_ANSWER = 5000;

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const named = String(query.sujets ?? '')
    .split(',', MAX_SUBJECTS_PER_REQUEST + 1)
    .filter((part) => part !== '');
  if (named.length > MAX_SUBJECTS_PER_REQUEST) {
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
  const posts = (
    family.length > 0
      ? publicationsOfRegions(artifact, list, family)
      : publicationsOfRegion(artifact, list, region)
  ).slice(0, MAX_POSTS_PER_ANSWER);

  const closed = artifact.years[1] < new Date().getUTCFullYear();
  const maxAge = closed ? 31536000 : 3600;
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);

  return { years: artifact.years, subjects: asked, posts };
});
