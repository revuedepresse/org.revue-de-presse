// Each edition's map is clustered and named from its own articles, so there
// is one artifact per edition and the app reads them as one. The alternative
// — one clustering over every list — names a US region with the word the
// French articles in it happened to carry.

import type { TopicMapArtifact } from './topic-map-artifact';
import type { TopicPublicationsArtifact } from './topic-publications';

export const mergeTopicMaps = (
  first: TopicMapArtifact | undefined,
  second: TopicMapArtifact | undefined,
): TopicMapArtifact | undefined => {
  if (!first) return second;
  if (!second) return first;

  const held = new Map(first.lists.map((entry) => [entry.list, entry]));
  for (const entry of second.lists) {
    if (entry.map.regions.length === 0 && held.has(entry.list)) continue;
    held.set(entry.list, entry);
  }

  return { ...first, ...second, lists: [...held.values()] };
};

export const mergeTopicPublications = (
  first: TopicPublicationsArtifact | undefined,
  second: TopicPublicationsArtifact | undefined,
): TopicPublicationsArtifact | undefined => {
  if (!first) return second;
  if (!second) return first;

  // The second file's regions index its own posts; behind the first file's
  // they are that many places further along.
  const offset = first.posts.length;
  const moved = second.lists.map((entry) => ({
    ...entry,
    regions: Object.fromEntries(
      Object.entries(entry.regions).map(([region, posts]) => [
        region,
        posts.map((at) => at + offset),
      ]),
    ),
  }));

  const held = new Map(first.lists.map((entry) => [entry.list, entry]));
  for (const entry of moved) {
    // A run that drew nothing for a list says nothing about it; the other
    // file's entry stands rather than being emptied by this one.
    if (Object.keys(entry.regions).length === 0 && held.has(entry.list)) continue;
    held.set(entry.list, entry);
  }

  return {
    ...first,
    ...second,
    posts: [...first.posts, ...second.posts],
    lists: [...held.values()],
  };
};
