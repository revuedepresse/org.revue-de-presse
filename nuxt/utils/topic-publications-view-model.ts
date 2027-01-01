// A subject's publications, read as the daily review reads a day's.
//
// The year review states no reply count: the snapshots never carried one, and
// a card that printed "0 réponses" would assert something nobody counted. The
// cards are rendered with their metrics hidden for that reason.

import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { avatarThumbnail } from './bluesky-posts';
import { renderPostBody } from './clean-text';
import { picturesOnCard } from './post-illustrations';
import { readableText } from './publication-text';
import type { PublisherListId } from './publisher-lists';
import type { PublicationRecord, TopicPublicationsArtifact } from './topic-publications';

// What a subject's posts are ranked by: how far each travelled. A share
// carries a post to readers who do not follow its author, which a like does
// not, so shares lead and likes break their ties; the day breaks the rest,
// newest first, so the order never depends on how the file was written.
const byTravel = (a: PublicationRecord, b: PublicationRecord): number =>
  b.reposts - a.reposts || b.likes - a.likes || b.at.localeCompare(a.at);

export const publicationsOfRegion = (
  artifact: TopicPublicationsArtifact,
  list: PublisherListId,
  region: number,
): PublicationRecord[] => {
  const entry = artifact.lists.find((candidate) => candidate.list === list);
  const held = entry?.regions[String(region)];
  if (!held) return [];
  return held
    .map((at) => artifact.posts[at])
    .filter((post): post is PublicationRecord => post !== undefined)
    .sort(byTravel);
};

export const publicationsOfRegions = (
  artifact: TopicPublicationsArtifact,
  list: PublisherListId,
  regions: number[],
): PublicationRecord[] => {
  const entry = artifact.lists.find((candidate) => candidate.list === list);
  if (!entry) return [];
  const held = new Set<number>();
  for (const region of regions) {
    for (const at of entry.regions[String(region)] ?? []) held.add(at);
  }
  return [...held]
    .map((at) => artifact.posts[at])
    .filter((post): post is PublicationRecord => post !== undefined)
    .sort(byTravel);
};

// "franceculture.fr" → "France culture": the same rough reading the daily
// review gives a handle, since the snapshots store no display name.
export const deriveAuthorName = (handle: string): string => {
  if (!handle) return 'Inconnu';
  const stem = handle.replace(/\.[a-z.]+$/i, '');
  return stem.charAt(0).toUpperCase() + stem.slice(1);
};

export const publicationCards = (
  records: PublicationRecord[],
  only?: number,
  illustrationsBase?: string,
): BlueskyPost[] =>
  records
    .filter((record) => only === undefined || Number(record.at.slice(0, 4)) === only)
    .map((record, order) => ({
    id: record.url ?? `${record.handle}-${record.at}-${order}`,
    authorName: deriveAuthorName(record.handle),
    authorHandle: record.handle,
    authorAvatarUrl: avatarThumbnail(record.avatar),
    body: renderPostBody(readableText(record.text)),
    publishedAt: new Date(record.at),
    metrics: { replies: 0, reposts: record.reposts, likes: record.likes },
    ...picturesOnCard(record.media, illustrationsBase),
    ...(record.url ? { publicationUrl: record.url } : {}),
    }));
