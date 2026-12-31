// Every view the sitemap advertises, held against what answers it: the page,
// the redirect from its retired spelling, and the way to the other edition.

import { describe, expect, it } from 'vitest';
import frenchMap from '../server/assets/revue-de-l-annee/topic-map.json';
import usMap from '../server/assets/revue-de-l-annee/topic-map.us.json';
import frenchPresses from '../server/assets/revue-de-l-annee/two-presses.json';
import usPresses from '../server/assets/revue-de-l-annee/two-presses.us.json';
import { holdingsFrom, reviewPathAnswerFor } from '../server/middleware/review-path-redirect';
import { yearReviewHtmlPathFor } from '../utils/addresses';
import { inSiteVocabulary } from '../utils/artifact-vocabulary';
import { counterpartKeyword } from '../utils/keyword-counterparts';
import type { PublisherListId } from '../utils/publisher-lists';
import { parseReviewPath, type ReviewAddress } from '../utils/review-path';
import type { TopicMapArtifact } from '../utils/topic-map-artifact';
import { mergeTopicMaps } from '../utils/topic-map-merge';
import { otherEditionReview } from '../utils/year-review-editions';
import { YEAR_REVIEW_VARIANTS } from './build-urls';
import { reviewSourcesFromArtifacts } from './review-sources';
import { reviewSitemapAddresses } from './review-urls';

const mapOf = (artifact: unknown) => inSiteVocabulary(artifact as TopicMapArtifact);
const maps = mergeTopicMaps(mapOf(frenchMap), mapOf(usMap));
const holdings = async (list: PublisherListId) =>
  holdingsFrom(list, maps, list === 'us' ? usPresses : frenchPresses);

const answer = (path: string, query: Record<string, string> = {}) =>
  reviewPathAnswerFor(path, query, holdings);

const advertised = reviewSitemapAddresses(YEAR_REVIEW_VARIANTS, reviewSourcesFromArtifacts()).map(
  ({ path }) => ({ path, view: parseReviewPath(path) as ReviewAddress }),
);

const retiredQuery = ({ tab, period, opened }: ReviewAddress): Record<string, string> => ({
  ...(tab === undefined ? {} : { onglet: tab }),
  ...(period === undefined ? {} : { par: period.grain, semaine: period.key }),
  ...(opened === undefined ? {} : { [opened.kind]: opened.name }),
});

describe('every view of the review the sitemap advertises', () => {
  it('is served at the address advertised', async () => {
    expect(advertised.length).toBeGreaterThan(1500);
    for (const { path, view } of advertised) {
      expect(view, path).toBeDefined();
      expect(await answer(path), path).toBeUndefined();
    }
  });

  it('is where its retired spelling leads, and stays there with the query put back', async () => {
    for (const { path, view } of advertised) {
      const query = retiredQuery(view);
      const bare = yearReviewHtmlPathFor(view);
      if (path === bare) continue;
      expect(await answer(bare, query), path).toEqual({ redirect: path });
      expect(await answer(path, query), path).toBeUndefined();
    }
  });

  it('crosses to an address the other edition serves, period and keyword included', async () => {
    for (const { path, view } of advertised) {
      const across = otherEditionReview(view);
      expect(across, path).toBeDefined();
      expect(await answer(across!.href), `${path} to ${across!.href}`).toBeUndefined();

      const there = parseReviewPath(across!.href);
      expect(there?.period, path).toEqual(view.period);
      if (view.opened?.kind === 'sujet') {
        expect(there?.opened?.name, path).toBe(counterpartKeyword(view.opened.name, across!.locale));
      }
    }
  });
});

describe('every period, keyword and outlet the review holds', () => {
  it('is advertised by some address', () => {
    const periods = new Set(advertised.map(({ view }) => `${view.list === 'us'} ${view.period?.key}`));
    const names = new Set(advertised.map(({ view }) => `${view.list} ${view.opened?.name}`));

    for (const [us, presses] of [[false, frenchPresses], [true, usPresses]] as const) {
      for (const { start } of presses.weeks) expect(periods).toContain(`${us} ${start}`);
      for (const { start } of presses.months) expect(periods).toContain(`${us} ${start.slice(0, 7)}`);
    }
    for (const { list, map } of maps!.lists) {
      for (const { label } of map.regions) expect(names).toContain(`${list} ${label}`);
    }
  });
});
