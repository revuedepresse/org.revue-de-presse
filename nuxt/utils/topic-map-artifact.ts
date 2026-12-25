// The map as it is stored: one per publisher list, every list reading the same
// regions in the same places.
//
// The clustering and the projection are computed once over every post, so a
// region id means the same subject in every list and a region sits where the
// whole corpus put it. Read a list alone and its regions would drift — a list
// holding one article of a region would centre that region on that article —
// and the reader would learn a different map on every page.

import { PUBLISHER_LIST_IDS, type PublisherListId } from './publisher-lists';
import { buildTopicMap, type MapArticle, type TopicMap, type TopicMapInput } from './topic-map';

export type TopicMapList = { list: PublisherListId; map: TopicMap };

export type TopicMapArtifact = {
  years: [number, number];
  lists: TopicMapList[];
};

export type TopicMapArtifactInput = TopicMapInput & { years: [number, number] };

export const buildTopicMapArtifact = (input: TopicMapArtifactInput): TopicMapArtifact => {
  const whole = buildTopicMap(input);
  const places = new Map(whole.regions.map((region) => [region.id, { x: region.x, y: region.y }]));

  return {
    years: input.years,
    lists: PUBLISHER_LIST_IDS.map((list) => {
      const held: number[] = [];
      input.articles.forEach((article, index) => {
        if (article.lists.includes(list)) held.push(index);
      });

      const map = buildTopicMap({
        ...input,
        articles: held
          .map((index) => input.articles[index])
          .filter((article): article is MapArticle => article !== undefined),
        assignment: held.map((index) => input.assignment[index] ?? -1),
      });

      const regions = map.regions
        .filter((region) => region.articles > 0)
        .map((region) => ({ ...region, ...(places.get(region.id) ?? {}) }));
      const kept = new Set(regions.map((region) => region.id));

      return {
        list,
        map: {
          ...map,
          regions,
          edges: map.edges.filter((edge) => kept.has(edge.from) && kept.has(edge.to)),
        },
      };
    }),
  };
};
