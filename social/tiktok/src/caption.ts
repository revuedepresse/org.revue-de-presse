import type { Highlight, PublisherList } from './types.ts';
import { handleToDisplayName, knownDisplayName } from '@revue-de-presse/social-shared/displayNames';
import { handleToHashtag } from './handleToHashtag.ts';
import { websiteFor } from '@revue-de-presse/social-shared/websiteFor';
import { TIKTOK_ACCOUNTS, mentionFor, type TikTokAccount } from './tiktokMentions.ts';
import { htmlUrlFor } from './siteAddresses.ts';
import { localeForPublisherList, longDateIn, type Locale } from '@revue-de-presse/social-shared/publisherLocale';

const STATIC_HASHTAGS: Record<Locale, string[]> = {
  'fr-FR': ['#RevueDePresse', '#Médias', '#Bluesky', '#Actu', '#Presse', '#Journalisme'],
  'en-US': ['#PressReview', '#Media', '#Bluesky', '#News', '#Press', '#Journalism'],
};
const COOP_MEMBERS_URL = 'https://coop-medias.org/les-medias-independants/';

// How many of the day's sources the tail credits, by hashtag and by mention.
export const SOURCES_TAGGED = 3;

function dayUrl(isoDate: string, list: PublisherList): string {
  return htmlUrlFor({ day: isoDate, list });
}
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=org.revue_2_presse';

function uniqueInOrder<T>(xs: T[]): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const x of xs) {
    if (!seen.has(x)) {
      seen.add(x);
      out.push(x);
    }
  }
  return out;
}

export type { PublisherList };

// The headline, and the words that introduce the outlets, in the language the
// list publishes in. An edition is a publication of its own rather than a
// translation, so each sentence is written for its own readers instead of
// assembled from fragments that have to agree across languages.
const HEADLINE: Record<PublisherList, (count: number, day: string) => string> = {
  'fr': (count, day) =>
    `Top ${count} des publications de presse parmi les plus relayées sur Bluesky le ${day}.`,
  'coop-medias': (count, day) =>
    `Top ${count} des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le ${day}.`,
  'us': (count, day) =>
    `The ${count} most-shared posts from US news outlets on Bluesky, ${day}.`,
};

// The colon belongs to the phrase, not to the template: French puts a space
// before it and English does not.
const LINE_UP: Record<Locale, string> = {
  'fr-FR': 'Au programme :',
  'en-US': 'Featuring:',
};

// Only the source of each publication is read.
export function buildCaption(
  highlights: readonly Pick<Highlight, 'screenName'>[],
  isoDate: string,
  list: PublisherList = 'fr',
  accounts: Record<string, TikTokAccount> = TIKTOK_ACCOUNTS,
  asOf: Date = new Date(),
): string {
  if (highlights.length === 0) {
    throw new Error('buildCaption: no highlights to render');
  }
  const sources = uniqueInOrder(highlights.map((h) => h.screenName));
  const locale = localeForPublisherList(list);
  // An outlet is credited by its TikTok account when it has one. Failing
  // that, the English edition writes the masthead and the French ones the
  // address, each being what a reader of that edition is shown elsewhere.
  const nameBeforeAddress = locale === 'en-US';
  const sourceList = sources
    .map((handle) => {
      const name = knownDisplayName(handle);
      if (nameBeforeAddress && name !== undefined) return name;

      return websiteFor(handle) ?? handleToDisplayName(handle);
    })
    .join(' · ');

  const tagged = sources.slice(0, SOURCES_TAGGED);
  const sourceHashtags = uniqueInOrder(tagged.map(handleToHashtag));
  const staticTags = STATIC_HASHTAGS[locale].filter((t) => !sourceHashtags.includes(t));
  const hashtags = [...sourceHashtags, ...staticTags].join(' ');
  const mentions = uniqueInOrder(
    tagged.map((handle) => mentionFor(handle, accounts, asOf)).filter((m): m is string => m !== null),
  ).join(' ');

  const caption = [
    HEADLINE[list](highlights.length, longDateIn(locale, isoDate, { weekday: true })),
    '',
    `${LINE_UP[locale]} ${sourceList}`,
    '',
    `🔗 ${dayUrl(isoDate, list)}`,
    ...(list === 'coop-medias' ? [`📰 ${COOP_MEMBERS_URL}`] : []),
    `📱 ${PLAY_STORE_URL}`,
    '',
    hashtags,
    ...(mentions === '' ? [] : [mentions]),
  ].join('\n');

  if (caption.length > 2200) {
    throw new Error(`Caption exceeds TikTok limit: ${caption.length}/2200`);
  }
  return caption;
}
