// Every article behind a subject, as the daily review lists a day's.
//
// The map's own artifact carries counts and a handful of quotes: a reader who
// asks what a subject was made of is asking for the articles, all of them, so
// they live here, in a file the page never downloads whole. One route serves
// one subject's worth.
//
// A post is stored once and pointed at by index: the three lists overlap by
// construction — `fr-coop-medias` is the union of the other two — and the text
// is the heavy part.

import { bskyPostUrl } from './bluesky-posts';
import type { PostMedia } from './post-media';
import { avatarThumbnail } from './bluesky-posts';
import { PUBLISHER_LIST_IDS, type PublisherListId } from './publisher-lists';

export type PublicationArticle = {
  day: string;
  // Local timestamp, 'YYYY-MM-DDTHH:mm:ss': a card states the hour.
  at: string;
  lists: PublisherListId[];
  handle: string;
  text: string;
  likes: number;
  reposts: number;
  engagement: number;
  uri?: string;
  avatar?: string;
};

export type PublicationRecord = {
  handle: string;
  text: string;
  at: string;
  likes: number;
  reposts: number;
  avatar?: string;
  url?: string;
  media?: PostMedia[];
};

export type TopicPublicationsList = {
  list: PublisherListId;
  // Region id as written by the map, to the posts it holds, loudest first.
  regions: Record<string, number[]>;
};

export type TopicPublicationsArtifact = {
  years: [number, number];
  posts: PublicationRecord[];
  lists: TopicPublicationsList[];
};

export type TopicPublicationsInput = {
  articles: PublicationArticle[];
  assignment: number[];
  years: [number, number];
};

const recordOf = (article: PublicationArticle): PublicationRecord => {
  const avatar = avatarThumbnail(article.avatar);
  const url = bskyPostUrl(article.uri);
  return {
    handle: article.handle,
    text: article.text,
    at: article.at,
    likes: article.likes,
    reposts: article.reposts,
    ...(avatar ? { avatar } : {}),
    ...(url ? { url } : {}),
  };
};

export const buildTopicPublications = (
  input: TopicPublicationsInput,
): TopicPublicationsArtifact => {
  const posts = input.articles.map(recordOf);

  const order = input.articles
    .map((article, index) => ({ article, index }))
    .sort((a, b) => b.article.engagement - a.article.engagement);

  return {
    years: input.years,
    posts,
    lists: PUBLISHER_LIST_IDS.map((list) => {
      const regions: Record<string, number[]> = {};
      for (const { article, index } of order) {
        const region = input.assignment[index];
        if (region === undefined || region < 0) continue;
        if (!article.lists.includes(list)) continue;
        (regions[String(region)] ??= []).push(index);
      }
      return { list, regions };
    }),
  };
};
