// Reads a year-review bundle from the server assets.
//
// Through Nitro's server storage, not node:fs against a path built from
// process.cwd(): the deployed function has no source tree beside it, so a
// filesystem read works under `pnpm dev` and returns ENOENT in production.
//
// The bundles live in server/assets/, which is the mount Nitro actually
// provides. public/ is served by the static handler and is not in storage at
// all, so reading it this way returns nothing in every environment — and the
// pages render empty rather than failing, which is how that went unnoticed
// until a built page was looked at.
//
// Undefined and "unreadable" are deliberately the same answer here, because
// the caller's response to both is the same 404: the file is part of the build
// and a corrupt one is a build problem, not a request problem.

import type { YearReviewVariant } from '../../utils/addresses';
import type { YearReviewBundle } from '../../utils/year-review-bundle';
import type { TwoPressesArtifact } from '../../utils/two-presses-artifact';
import type { YearThemes } from '../../utils/year-themes-artifact';
import type { TopicMapArtifact } from '../../utils/topic-map-artifact';
import type { MediaHolder } from '../../utils/media-holders';
import type { TopicPublicationsArtifact } from '../../utils/topic-publications';
import type { ComparisonGrid } from '../../utils/year-review-grid';
import { apiIdOf, type PublisherListId } from '../../utils/publisher-lists';
import { DEFAULT_LOCALE, localeForList } from '@revue-de-presse/addresses';
import { inSiteVocabulary } from '../../utils/artifact-vocabulary';
import { mergeTopicMaps, mergeTopicPublications } from '../../utils/topic-map-merge';

// The artifacts are named as the API named the list, not as the site spells
// it: those files were written before the site renamed its lists, and the
// API's vocabulary is what they carry.
export const yearReviewAssetKey = (variant: YearReviewVariant): string =>
  `revue-de-l-annee/${variant.year}-${apiIdOf(variant.list)}.json`;

export const readYearReviewBundle = async (
  variant: YearReviewVariant,
): Promise<YearReviewBundle | undefined> => {
  try {
    const asset = await useStorage('assets:server').getItem(yearReviewAssetKey(variant));
    if (asset === null || asset === undefined) return undefined;
    // A built asset can arrive as a string or as already-parsed JSON,
    // depending on the storage driver; accept both.
    if (typeof asset === 'string')
      return inSiteVocabulary(JSON.parse(asset) as YearReviewBundle);
    return inSiteVocabulary(asset as YearReviewBundle);
  } catch {
    return undefined;
  }
};

// The comparison grid: one asset for the whole pair of years, because it is
// one figure. Every year-review page renders the same grid and marks its own
// cell, so storing it per page would be six copies of one artifact that could
// then disagree with each other.
export const COMPARISON_GRID_ASSET_KEY = 'revue-de-l-annee/comparison-grid.json';

export const readComparisonGrid = async (): Promise<ComparisonGrid | undefined> => {
  try {
    const asset = await useStorage('assets:server').getItem(COMPARISON_GRID_ASSET_KEY);
    if (asset === null || asset === undefined) return undefined;
    if (typeof asset === 'string')
      return inSiteVocabulary(JSON.parse(asset) as ComparisonGrid);
    return inSiteVocabulary(asset as ComparisonGrid);
  } catch {
    return undefined;
  }
};

// One artifact for every list and both years, for the same reason the grid is
// one: the layout is solved across all of them, so splitting it per page would
// let the copies disagree about where a medium sits.


// One artifact for every list and both years, like the grid: the weeks are
// paired across years, so splitting it per page would store the same pairing
// six times.
export const YEAR_THEMES_ASSET_KEY = 'revue-de-l-annee/themes.json';

export const readYearThemes = async (): Promise<YearThemes | undefined> => {
  try {
    const asset = await useStorage('assets:server').getItem(YEAR_THEMES_ASSET_KEY);
    if (asset === null || asset === undefined) return undefined;
    if (typeof asset === 'string')
      return inSiteVocabulary(JSON.parse(asset) as YearThemes);
    return inSiteVocabulary(asset as YearThemes);
  } catch {
    return undefined;
  }
};

// One artifact for the year under review: 52 weeks, both press worlds, and the
// same ISO week a year earlier. Served whole so the week scrubber moves without
// a round trip per week.
export const TWO_PRESSES_ASSET_KEY = 'revue-de-l-annee/two-presses.json';


// One artifact for every list and both years, like the themes: the clustering
// and the projection are computed once over the whole corpus, so splitting it
// per page would store the same regions in the same places three times.
export const TOPIC_MAP_ASSET_KEY = 'revue-de-l-annee/topic-map.json';
// One artifact per edition: each map's subjects are clustered and named from
// the articles of the lists it draws, so no French word names a US region.
export const US_TOPIC_MAP_ASSET_KEY = 'revue-de-l-annee/topic-map.us.json';

const readArtifact = async <T>(key: string): Promise<T | undefined> => {
  try {
    const asset = await useStorage('assets:server').getItem(key);
    if (asset === null || asset === undefined) return undefined;
    if (typeof asset === 'string') return inSiteVocabulary(JSON.parse(asset) as T);
    return inSiteVocabulary(asset as T);
  } catch {
    return undefined;
  }
};

// One artifact per edition, so a list is read against the lists of its own
// edition — or, where the edition has one, against nothing.
export const readTwoPresses = async (
  list: PublisherListId = 'presse-francaise',
): Promise<TwoPressesArtifact | undefined> => {
  const key =
    localeForList(list) === DEFAULT_LOCALE
      ? TWO_PRESSES_ASSET_KEY
      : `revue-de-l-annee/two-presses.${apiIdOf(list)}.json`;

  return readArtifact<TwoPressesArtifact>(key);
};

// The holdings are recorded for the French press alone: the source covers
// that press and no other.
export const MEDIA_HOLDERS_ASSET_KEY = 'revue-de-l-annee/media-holders.json';

export const readTopicMap = async (): Promise<TopicMapArtifact | undefined> => {
  const merged = mergeTopicMaps(
    await readArtifact<TopicMapArtifact>(TOPIC_MAP_ASSET_KEY),
    await readArtifact<TopicMapArtifact>(US_TOPIC_MAP_ASSET_KEY),
  );

  if (merged === undefined) return merged;

  const holders = await readArtifact<MediaHolder[]>(MEDIA_HOLDERS_ASSET_KEY);

  if (holders === undefined || holders.length === 0) return merged;

  return {
    ...merged,
    lists: merged.lists.map((entry) =>
      entry.list === 'presse-francaise' ? { ...entry, map: { ...entry.map, holders } } : entry,
    ),
  };
};

// The articles behind every subject, in their own asset: seven megabytes no
// page should ever download whole, read server-side so a route can answer
// with one subject's worth.
export const TOPIC_PUBLICATIONS_ASSET_KEY = 'revue-de-l-annee/topic-map-publications.json';
export const US_TOPIC_PUBLICATIONS_ASSET_KEY =
  'revue-de-l-annee/topic-map-publications.us.json';

export const readTopicPublications = async (): Promise<TopicPublicationsArtifact | undefined> =>
  mergeTopicPublications(
    await readArtifact<TopicPublicationsArtifact>(TOPIC_PUBLICATIONS_ASSET_KEY),
    await readArtifact<TopicPublicationsArtifact>(US_TOPIC_PUBLICATIONS_ASSET_KEY),
  );
