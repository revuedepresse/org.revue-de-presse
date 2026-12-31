// How many distinct titles carried a keyword, counted from the publications
// the page lists under it.
//
// The map's own `outlets` is the carrier board: the four widest, kept so a
// node can show faces. It cannot answer breadth — four is four whether forty
// titles said the word or five did. The publications record holds every post
// of every region, so the count comes from there and a reader can verify it
// by opening the node and reading the handles.

import type { PublisherListId } from './publisher-lists';
import type { TopicPublicationsArtifact } from './topic-publications';

export const carriersPerRegion = (
  publications: TopicPublicationsArtifact,
  list: PublisherListId,
): Map<number, number> => {
  const held = publications.lists.find((entry) => entry.list === list);
  const counted = new Map<number, number>();
  if (!held) return counted;

  for (const [id, posts] of Object.entries(held.regions)) {
    const titles = new Set<string>();
    for (const at of posts) {
      const handle = publications.posts[at]?.handle;
      if (handle) titles.add(handle);
    }
    counted.set(Number(id), titles.size);
  }
  return counted;
};
