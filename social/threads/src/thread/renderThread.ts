import { cleanText } from '@revue-de-presse/social-shared/cleanText';
import { handleToDisplayName } from '@revue-de-presse/social-shared/displayNames';
import { logger } from '@revue-de-presse/social-shared/logger';
import { localeForPublisherList, longDateIn, type Locale } from '@revue-de-presse/social-shared/publisherLocale';
import type { VettedAccount } from '@revue-de-presse/social-shared/revueDePresseClient';
import type { PhotographedPublication, PublisherList, Sidecar } from '@revue-de-presse/social-shared/sidecar';

import { fits, postLength, trimToFit } from './fit.ts';

export type ThreadPost = { text: string; topicTag: string; videoUrl?: string };

export type RenderDailyPostOpts = Omit<RenderThreadOpts, 'detailed' | 'newsletterUrl'> & {
  listed?: number;
};

export type RenderThreadOpts = {
  videoUrl: string;
  dayUrl: string;
  appUrl: string;
  newsletterUrl: string;
  // Used by the coop-medias thread only.
  membersUrl?: string;
  detailed?: number;
  // The vetted Threads accounts; an outlet absent from them is named, not mentioned.
  accounts?: readonly Pick<VettedAccount, 'publisherHandle' | 'username'>[];
};

export const DETAILED_ITEMS = 3;
export const LISTED_ITEMS = 10;
export const MIN_LISTED = 3;

export class ThreadTooShort extends Error {
  constructor(named: number, detailed: number) {
    super(`the sidecar names ${named} publications, the thread details ${detailed}`);
    this.name = 'ThreadTooShort';
  }
}

const TOPIC_TAG: Record<PublisherList, string> = {
  fr: 'RevueDePresse',
  'coop-medias': 'RevueDePresse',
  us: 'PressReview',
};

export const TIME_ZONE: Record<Locale, string> = {
  'fr-FR': 'Europe/Paris',
  'en-US': 'America/New_York',
};

const LEAD: Record<PublisherList, (count: number, day: string) => string> = {
  fr: (count, day) =>
    `Top ${count} des publications de presse parmi les plus relayées sur Bluesky le ${day} :`,
  'coop-medias': (count, day) =>
    `Top ${count} des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le ${day} :`,
  us: (count, day) => `The ${count} most-shared posts from US news outlets on Bluesky, ${day}:`,
};

const ROSTER_LEAD: Record<PublisherList, (count: number, day: string) => string> = {
  fr: (count, day) => `Les ${count} médias les plus relayés sur Bluesky le ${day} :`,
  'coop-medias': (count, day) =>
    `Les ${count} médias de Coop-médias les plus relayés sur Bluesky le ${day} :`,
  us: (count, day) => `The ${count} most-shared US news outlets on Bluesky, ${day}:`,
};

const ROSTER_DAY: Record<Locale, (url: string) => string> = {
  'fr-FR': (url) => `🗓 Le top 10 commenté du jour : ${url}`,
  'en-US': (url) => `🗓 The day's annotated top 10: ${url}`,
};

const DAY_PAGE: Record<PublisherList, (url: string) => string> = {
  fr: (url) => `Le top 10 complet du jour : ${url}`,
  'coop-medias': (url) => `Le top 10 complet des médias de Coop-médias : ${url}`,
  us: (url) => `The day's full top 10: ${url}`,
};

const MEMBERS = (url: string): string => `Les médias indépendants de Coop-médias : ${url}`;

const INSTALL_APP: Record<Locale, (url: string) => string> = {
  'fr-FR': (url) => `Installez l'application depuis votre téléphone Android : ${url}`,
  'en-US': (url) => `Install the app on your Android phone: ${url}`,
};

const SUBSCRIBE: Record<PublisherList, (url: string) => string> = {
  fr: (url) =>
    `Pour recevoir chaque matin le top 10 des médias français par e-mail, inscrivez-vous à la lettre d'information : ${url}`,
  'coop-medias': (url) =>
    `Pour recevoir chaque matin le top 10 des médias de Coop-médias par e-mail, inscrivez-vous à la lettre d'information : ${url}`,
  us: (url) =>
    `To get the day's 10 most-shared posts by email every morning, subscribe to the US media newsletter: ${url}`,
};

const LINK = /(?:https?:\/\/|(?<![\p{L}\p{N}])www\.(?=[\p{L}\p{N}]))\S+|(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}\/\S*/giu;

const EMPTY_BRACKETS = /\(\s*\)|\[\s*\]|«\s*»/g;
const DANGLING = /[\s:|—–\-(\[«→➡👉]+$/u;
const DANGLING_BEFORE_ELLIPSIS = /[\s,;:.!?…|—–\-(\[«→➡👉]+$/u;

// The closing brackets a removed link took with it, whose openers stay in the text.
function closersOwedBy(link: string): string {
  return ['()', '[]', '«»']
    .map(([open, close]) => close.repeat(Math.max(0, link.split(close).length - link.split(open).length)))
    .join('');
}

// On Threads a link, `#` or `@` in publication text acts as a preview, a topic tag or a mention.
function snippetFrom(text: string): string {
  return cleanText(text)
    .replace(LINK, (link) => ` ${closersOwedBy(link)}`)
    .replace(/#|(?<![\p{L}\p{N}])@/gu, '')
    .replace(EMPTY_BRACKETS, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(?<=[^\s«]) (?=[)\]])/g, '')
    .replace(DANGLING, '')
    .trim();
}

// The platform may link an unschemed domain, so each distinct one takes a link slot.
const BARE_DOMAIN = /(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?![\p{L}\p{N}])/gu;
const MAX_LINKS = 5;

// Ends the snippet before the domain that, with the name's and the item's URL, would exceed MAX_LINKS.
function withinLinkLimit(snippet: string, name: string): string {
  const domains = new Set(Array.from(name.matchAll(BARE_DOMAIN), (match) => match[0].toLowerCase()));
  for (const match of snippet.matchAll(BARE_DOMAIN)) {
    domains.add(match[0].toLowerCase());
    if (domains.size > MAX_LINKS - 1) {
      return snippet.slice(0, Math.max(0, snippet.lastIndexOf(' ', match.index)));
    }
  }

  return snippet;
}

// Throws PostTooLong rather than leave the platform to truncate.
const whole = (text: string): string => trimToFit(text, '', '').text;

function itemText(item: PhotographedPublication, name: string, locale: Locale): string {
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE[locale],
  }).format(new Date(item.date));
  // The item's URL precedes the snippet so that it stays the post's first link.
  const fixed = `${item.rank}. ${time} — ${name}\n${item.url}`;
  const join = '\n\n';
  const snippet = snippetFrom(item.text);

  const linkable = withinLinkLimit(snippet, name);

  const full = trimToFit(fixed, linkable, join);
  if (full.trimmed === 0 && linkable === snippet) return full.text;

  // Cut again with room for the ellipsis.
  const cut = trimToFit(`${fixed}…`, linkable, join);
  const kept = cut.text.slice(`${fixed}…${join}`.length).replace(DANGLING_BEFORE_ELLIPSIS, '');
  const trimmed = cut.trimmed + postLength(snippet).chars - postLength(linkable).chars;
  logger.info({ rank: item.rank, trimmed }, 'renderThread: snippet trimmed');

  return kept === '' ? fixed : `${fixed}${join}${kept}…`;
}

export function renderThread(sidecar: Sidecar, opts: RenderThreadOpts): ThreadPost[] {
  const { list, photographed } = sidecar;
  const detailed = opts.detailed ?? DETAILED_ITEMS;
  if (photographed.length < detailed) {
    throw new ThreadTooShort(photographed.length, detailed);
  }

  const locale = localeForPublisherList(list);
  const topicTag = TOPIC_TAG[list];
  const post = (text: string): ThreadPost => ({ text, topicTag });
  const usernames = new Map(opts.accounts?.map((a) => [a.publisherHandle, a.username]));

  const root = whole(`${LEAD[list](detailed, longDateIn(locale, sidecar.date))}\n\n📱 ${opts.appUrl}`);
  const items = photographed.slice(0, detailed).map((item) => {
    const username = usernames.get(item.screenName);
    const name = username ? `@${username}` : handleToDisplayName(item.screenName).replaceAll('.', ' ');

    return post(itemText(item, name, locale));
  });
  const members = list === 'coop-medias' && opts.membersUrl ? [MEMBERS(opts.membersUrl)] : [];

  return [
    { ...post(root), videoUrl: opts.videoUrl },
    ...items,
    post(whole([DAY_PAGE[list](opts.dayUrl), ...members].join('\n\n'))),
    post(whole(INSTALL_APP[locale](opts.appUrl))),
    post(whole(SUBSCRIBE[list](opts.newsletterUrl))),
  ];
}

// One post, because the platform refuses every reply this app asks it to create.
// The video already shows the ranking with each headline, so the text names the
// outlets behind it and links the day rather than repeating what the video says.
export function renderDailyPost(sidecar: Sidecar, opts: RenderDailyPostOpts): ThreadPost {
  const { list, photographed } = sidecar;
  // A roster shorter than this reads as a top 10 that is not one.
  if (photographed.length < MIN_LISTED) {
    throw new ThreadTooShort(photographed.length, MIN_LISTED);
  }

  const locale = localeForPublisherList(list);
  const usernames = new Map(opts.accounts?.map((a) => [a.publisherHandle, a.username]));
  const named = photographed.slice(0, opts.listed ?? LISTED_ITEMS).map((item) => {
    const username = usernames.get(item.screenName);
    const name = username ? `@${username}` : handleToDisplayName(item.screenName).replaceAll('.', ' ');

    return `${item.rank}. ${name}`;
  });
  const tail = `📱 ${opts.appUrl}\n${ROSTER_DAY[locale](opts.dayUrl)}`;
  const day = longDateIn(locale, sidecar.date);

  // A roster one outlet shorter beats a refusal: drop from the end until it fits,
  // and let the lead's count follow what is actually named.
  for (let kept = named.length; kept > 0; kept -= 1) {
    const text = `${ROSTER_LEAD[list](kept, day)}\n\n${named.slice(0, kept).join(' · ')}\n\n${tail}`;
    if (fits(text)) {
      if (kept < named.length) {
        logger.info({ named: named.length, kept }, 'renderDailyPost: roster shortened to fit');
      }

      return { text, topicTag: TOPIC_TAG[list], videoUrl: opts.videoUrl };
    }
  }

  // Throws PostTooLong, naming what overflowed, rather than publishing a truncation.
  return {
    text: whole(`${ROSTER_LEAD[list](1, day)}\n\n${named[0]}\n\n${tail}`),
    topicTag: TOPIC_TAG[list],
    videoUrl: opts.videoUrl,
  };
}
