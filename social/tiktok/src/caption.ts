import type { Highlight, PublisherList } from './types.ts';
import { handleToDisplayName } from './displayNames.ts';
import { handleToHashtag } from './handleToHashtag.ts';
import { websiteFor } from './websiteFor.ts';
import { TIKTOK_ACCOUNTS, mentionFor, type TikTokAccount } from './tiktokMentions.ts';
import { htmlUrlFor } from './siteAddresses.ts';
import { localeForPublisherList, longDateIn, type Locale } from '@revue-de-presse/social-shared/publisherLocale';

const STATIC_HASHTAGS: Record<Locale, string[]> = {
  'fr-FR': ['#RevueDePresse', '#Médias', '#Bluesky', '#Actu', '#Presse', '#Journalisme'],
  'en-US': ['#PressReview', '#Media', '#Bluesky', '#News', '#Press', '#Journalism'],
};
const WEBSITE_URL = 'revue-de-presse.org';
const COOP_MEMBERS_URL = 'coop-medias.org/les-medias-independants/';

function dayUrl(isoDate: string, list: PublisherList): string {
  return htmlUrlFor({ day: isoDate, list }).replace(/^https:\/\//, '');
}
const PLAY_STORE_URL = 'play.google.com/store/apps/details?id=org.revue_2_presse';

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
    `Top ${count} of the most shared posts from US media outlets on Bluesky on ${day}.`,
};

// The colon belongs to the phrase, not to the template: French puts a space
// before it and English does not.
const LINE_UP: Record<Locale, string> = {
  'fr-FR': 'Au programme :',
  'en-US': "Today's line-up:",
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
  const sourceList = sources
    .map(
      (handle) =>
        mentionFor(handle, accounts, asOf) ?? websiteFor(handle) ?? handleToDisplayName(handle),
    )
    .join(' · ');
  const locale = localeForPublisherList(list);
  const sourceHashtags = uniqueInOrder(sources.map(handleToHashtag));
  const staticTags = STATIC_HASHTAGS[locale].filter((t) => !sourceHashtags.includes(t));
  const hashtags = [...sourceHashtags, ...staticTags].join(' ');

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
  ].join('\n');

  if (caption.length > 2200) {
    throw new Error(`Caption exceeds TikTok limit: ${caption.length}/2200`);
  }
  return caption;
}
