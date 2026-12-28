import { editionRoot, isPublished, localeForList, type Locale } from '@revue-de-presse/addresses';
// The RSS feeds the site publishes: one per publisher list, each carrying the
// same daily top 10 as the page for that list.
//
// /feed.xml stays the French media one. It predates the other lists, and a
// reader subscribed to it would silently change feed if the path were reused.
// Its title and description are kept verbatim for the same reason: a feed
// reader shows them as the subscription's name.
//
// The list is named on every source, including the French media; what varies
// is whether the upstream call forwards it, since the API ranks the French
// media without being asked (see server/api/highlights.get.ts).

import { slugForList, type PublisherListId } from './publisher-lists';

export type FeedSource = {
  path: string;
  list: PublisherListId;
  title: string;
  description: string;
};

export const FEED_ORIGIN = 'https://revue-de-presse.org';

export const FEED_SOURCES: [FeedSource, ...FeedSource[]] = [
  {
    path: '/feed.xml',
    list: 'presse-francaise',
    title: 'Revue de presse',
    description:
      'Retrouver chaque jour 10 publications médias ayant été parmi les plus relayées la veille.',
  },
  {
    path: '/feed-coop-medias.xml',
    list: 'medias-societaires-coop-medias',
    title: 'Revue de presse — Coop-médias',
    description:
      'Retrouver chaque jour 10 publications de Coop-médias ayant été parmi les plus relayées la veille.',
  },
  {
    path: '/feed-fr-coop-medias.xml',
    list: 'presse-francaise-et-medias-societaires-coop-medias',
    title: 'Revue de presse — Médias français + Coop-médias',
    description:
      'Retrouver chaque jour 10 publications des médias français et de Coop-médias ayant été parmi les plus relayées la veille, chacune comptée une fois.',
  },
  {
    path: '/feed-us.xml',
    list: 'us',
    title: 'Revue de presse — US media',
    description:
      'Ten posts from US news organizations that were among the most shared the day before.',
  },
];

// The page a feed's channel points at: its edition's home, carrying ?liste=
// when the list is not the one that page shows unasked. The edition's home
// follows the prefix flag, so the link is the address the site serves rather
// than one that redirects.
export const feedLink = (source: FeedSource): string => {
  const prefix = editionRoot(localeForList(source.list));
  const home = `${FEED_ORIGIN}${prefix}`;
  const slug = slugForList(source.list);
  if (slug === '') return home;

  // The site's root needs its slash before a query; a prefixed home must not
  // take one, the router matching paths strictly.
  return prefix === '' ? `${home}/?liste=${slug}` : `${home}?liste=${slug}`;
};

export const feedSourceByPath = (path: string | undefined): FeedSource | undefined =>
  FEED_SOURCES.find((source) => source.path === path);

// The feeds an unfinished edition contributes stay unadvertised and unserved
// until its flag is on.
export const publishedFeedSources = (): FeedSource[] =>
  FEED_SOURCES.filter((source) => isPublished(source.list));

// The feeds one edition offers: its own lists', never another edition's.
export const publishedFeedSourcesFor = (locale: Locale): FeedSource[] =>
  publishedFeedSources().filter((source) => localeForList(source.list) === locale);
