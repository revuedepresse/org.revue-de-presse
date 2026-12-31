import type { Highlight, PublisherList } from './types.ts';
import { cleanText } from '@revue-de-presse/social-shared/cleanText';
import { localeForPublisherList, longDateIn, type Locale } from '@revue-de-presse/social-shared/publisherLocale';
import { htmlUrlFor } from '@revue-de-presse/addresses/addresses';
import { publisherListFromKnownId } from '@revue-de-presse/addresses/publisher-lists';

export type RenderPostOpts = {
  // Whose top 10 this is. Defaults to French media.
  list?: PublisherList;
  // Sign-up page of the list's newsletter, invited to right before the full
  // review link. Omitted from the post if empty.
  newsletterUrl?: string;
  // The app's store listing, invited to on a line of its own. Omitted from
  // the post if empty. The press review's own address is not configured: the
  // post works it out from the day and the list it is already rendering.
  footerUrl?: string;
  // Hashtag printed on the last line. Omitted from the post if empty.
  hashtag?: string;
  // Optional transform applied to every piece of free-form text in the post —
  // each entry's headline body AND every URL (entry links plus the footer
  // link). Used by the LinkedIn posting path to apply LITTLE_TEXT escaping;
  // the dry-run path leaves it undefined so output stays human-readable.
  //
  // URLs are NOT exempt: LinkedIn parses LITTLE_TEXT before it auto-detects
  // and shortens links, so an unescaped reserved character inside a URL is
  // consumed as markup and silently corrupts the target. See the 2026-09-19
  // incident in test/renderPost.spec.ts.
  escapeText?: (s: string) => string;
};

// Each edition's sentences are written for its own readers rather than
// assembled from fragments, so the colon and its spacing belong to the phrase:
// French puts a space before it, English does not.
const HEADINGS: Record<PublisherList, (day: string) => string> = {
  fr: (day) => `Top 10 des publications de presse parmi les plus relayées sur Bluesky le ${day} :`,
  'coop-medias': (day) =>
    `Top 10 des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le ${day} :`,
  'us': (day) =>
    `The 10 most-shared posts from US news outlets on Bluesky, ${day}:`,
};

const NEWSLETTERS: Record<PublisherList, string> = {
  fr: "la lettre d'information des médias français",
  'coop-medias': "la lettre d'information dédiée à Coop-médias (coop-medias.org)",
  'us': 'the US media newsletter',
};

const SUBSCRIBE: Record<Locale, (what: string, url: string) => string> = {
  'fr-FR': (what, url) =>
    `Pour recevoir ce top 10 chaque matin, inscrivez-vous à ${what} : ${url}`,
  'en-US': (what, url) =>
    `To get this list every morning, subscribe to ${what}: ${url}`,
};

const FULL_REVIEW: Record<Locale, (url: string) => string> = {
  'fr-FR': (url) => `Retrouvez la revue de presse complète : ${url}`,
  'en-US': (url) => `Read the full press review: ${url}`,
};

// Worded as the Bluesky thread words it: the two publishers invite a reader
// to the same app in the same language.
const INSTALL_APP: Record<Locale, (url: string) => string> = {
  'fr-FR': (url) => `Installez l'application depuis votre téléphone Android : ${url}`,
  'en-US': (url) => `Install the app on your Android phone: ${url}`,
};

// As long as Bluesky lets a display name be.
const LONGEST_NAME = 64;

export function renderPost(
  highlights: Highlight[],
  isoDate: string,
  opts: RenderPostOpts = {},
): string {
  if (highlights.length === 0) {
    throw new Error('renderPost: no highlights to render');
  }
  const list = opts.list ?? 'fr';
  const locale = localeForPublisherList(list);
  const writtenDay = longDateIn(locale, isoDate);
  const escape = opts.escapeText ?? ((s: string) => s);
  const entries = highlights.map((h, i) => {
    const rank = String(i + 1).padStart(2, ' ');
    const text = escape(cleanText(h.text).replace(/\s+/g, ' ').trim());
    // A handle is a domain, which LinkedIn turns into a link, shortened once long.
    const given = h.displayName?.replace(/[\s\p{Cc}]+/gu, ' ').trim() ?? '';
    const name = given !== '' && [...given].length <= LONGEST_NAME ? given : h.screenName;
    const lines = [`${rank}. ${escape(name)}`];
    if (text) lines.push(`    ${text}`);
    lines.push(`    ${escape(h.url)}`);
    return lines.join('\n');
  });
  const sections: string[] = [HEADINGS[list](writtenDay), '', entries.join('\n\n')];
  if (opts.newsletterUrl) {
    sections.push(
      '',
      SUBSCRIBE[locale](escape(NEWSLETTERS[list]), escape(opts.newsletterUrl)),
    );
  }
  const reviewUrl = htmlUrlFor({ day: isoDate, list: publisherListFromKnownId(list) });
  sections.push('', FULL_REVIEW[locale](escape(reviewUrl)));
  if (opts.footerUrl) {
    sections.push('', INSTALL_APP[locale](escape(opts.footerUrl)));
  }
  if (opts.hashtag) {
    sections.push('', opts.hashtag);
  }
  return sections.join('\n');
}
