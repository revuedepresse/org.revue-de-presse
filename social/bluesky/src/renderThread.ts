import type { Highlight, ThreadDraft, Reply, LinkRange, MentionRange, PublisherList } from './types.ts';
import { cleanText } from '@revue-de-presse/social-shared/cleanText';
import { localeForPublisherList, longDateIn, type Locale } from '@revue-de-presse/social-shared/publisherLocale';

export type RenderThreadOpts = {
  footerUrl?: string;
  hashtag?: string;
  // Whose top 3 this is. Defaults to French media.
  list?: PublisherList;
  // Sign-up page of that list's newsletter; omitted when empty.
  newsletterUrl?: string;
};

// Each edition's sentences are written for its own readers, so the colon and
// its spacing belong to the phrase: French puts a space before it, English
// does not.
const LEAD: Record<PublisherList, (day: string) => string> = {
  fr: (day) =>
    `Top 3 des publications de presse parmi les plus relayées sur Bluesky le ${day} :`,
  'coop-medias': (day) =>
    `Top 3 des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le ${day} :`,
  'us': (day) =>
    `The 3 most-shared posts from US news outlets on Bluesky, ${day}:`,
};

const INSTALL_APP: Record<Locale, (url: string) => string> = {
  'fr-FR': (url) => `Installez l'application depuis votre téléphone Android : ${url}`,
  'en-US': (url) => `Install the app on your Android phone: ${url}`,
};

const SUBSCRIBE: Record<PublisherList, (url: string) => string> = {
  fr: (url) =>
    `Pour recevoir chaque matin le top 10 des médias français par e-mail, inscrivez-vous à la lettre d'information : ${url}`,
  'coop-medias': (url) =>
    `Pour recevoir chaque matin le top 10 des médias de Coop-médias par e-mail, inscrivez-vous à la lettre d'information : ${url}`,
  'us': (url) =>
    `To get the day's 10 most-shared posts by email every morning, subscribe to the US media newsletter: ${url}`,
};

const MAX_GRAPHEMES = 300;

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

// Same shape as @atproto/api richtext detection: an `@` preceded by start /
// whitespace / `(`, then a `[a-zA-Z0-9.-]+` run ending on a word boundary
// (so trailing punctuation like `.` or `,` is left out of the capture).
const MENTION_REGEX = /(^|[\s(])@([a-zA-Z0-9.-]+)\b/g;
// A Bluesky handle is a domain: ≥2 labels, each starting & ending alphanumeric,
// hyphens allowed inside. Rules per https://atproto.com/specs/handle.
const HANDLE_VALIDATOR = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;

function findMentions(text: string): MentionRange[] {
  const out: MentionRange[] = [];
  for (const m of text.matchAll(MENTION_REGEX)) {
    const lead = m[1] ?? '';
    const handle = m[2];
    if (!HANDLE_VALIDATOR.test(handle)) continue;
    const atCharIdx = (m.index ?? 0) + lead.length;
    const byteStart = Buffer.byteLength(text.slice(0, atCharIdx), 'utf8');
    // handle is ASCII by regex, so byte length === char length; +1 for the `@`.
    const byteEnd = byteStart + 1 + handle.length;
    out.push({ handle, byteStart, byteEnd });
  }
  return out;
}

// Mirrors @atproto/api's bare-URL detection: `http(s)://` after start /
// whitespace / `(`, greedy up to the next whitespace.
const URL_REGEX = /(^|[\s(])(https?:\/\/\S+)/g;

// An address that ends this way was shortened by whoever wrote it down.
const CUT_ADDRESS = /(?:…|\.{3})[.,;:!?)]*$/u;

function findLinks(text: string): { start: number; uri: string }[] {
  const out: { start: number; uri: string }[] = [];
  for (const m of text.matchAll(URL_REGEX)) {
    const lead = m[1] ?? '';
    if (CUT_ADDRESS.test(m[2])) continue;
    // Trim trailing sentence punctuation that doesn't belong to the URL,
    // and a closing `)` that has no matching `(` inside the URI.
    let uri = m[2].replace(/[.,;:!?]+$/u, '');
    if (uri.endsWith(')') && !uri.includes('(')) uri = uri.slice(0, -1);
    if (uri.length === 0) continue;
    out.push({ uri, start: (m.index ?? 0) + lead.length });
  }
  return out;
}

const WHOLE_HOST = /^https?:\/\/[^/?#]+[/?#]/;

/**
 * The links of `fullText` as `text` shows them, `text` being `fullText` or what
 * `truncateGraphemes` left of it. An address cut short still leads to the whole
 * one, as long as its host can be read.
 */
export function linksShownIn(text: string, fullText: string): LinkRange[] {
  const kept = text === fullText ? text : text.replace(/…$/u, '');
  const out: LinkRange[] = [];
  for (const { start, uri } of findLinks(fullText)) {
    const shown = kept.slice(start, start + uri.length);
    const isCut = shown !== uri;
    if (isCut && !WHOLE_HOST.test(shown)) continue;
    const byteStart = Buffer.byteLength(text.slice(0, start), 'utf8');
    const label = isCut ? `${shown}…` : shown;
    out.push({ uri, byteStart, byteEnd: byteStart + Buffer.byteLength(label, 'utf8') });
  }
  return out;
}

export function graphemeLength(s: string): number {
  let n = 0;
  for (const _ of segmenter.segment(s)) n += 1;
  return n;
}

export function truncateGraphemes(s: string, max: number): string {
  if (graphemeLength(s) <= max) return s;
  const out: string[] = [];
  let count = 0;
  for (const seg of segmenter.segment(s)) {
    if (count + 1 > max - 1) break;
    out.push(seg.segment);
    count += 1;
  }
  let joined = out.join('');
  const lastSpace = joined.lastIndexOf(' ');
  if (lastSpace > 0 && joined.length - lastSpace < 30) joined = joined.slice(0, lastSpace);
  return joined.replace(/[\s,;:.!?-]+$/u, '') + '…';
}

function buildLead(date: string, opts: RenderThreadOpts): { text: string; linkRange?: LinkRange } {
  const list = opts.list ?? 'fr';
  const header = LEAD[list](date);
  const footer = opts.footerUrl
    ? INSTALL_APP[localeForPublisherList(list)](opts.footerUrl)
    : '';
  const tag = opts.hashtag ?? '';

  const candidates = [
    [header, footer, tag],
    [header, footer],
    [header, tag],
    [header],
  ];
  for (const parts of candidates) {
    const text = parts.filter(Boolean).join('\n\n');
    if (graphemeLength(text) <= MAX_GRAPHEMES) {
      if (opts.footerUrl && parts.includes(footer)) {
        const idx = text.lastIndexOf(opts.footerUrl);
        const byteStart = Buffer.byteLength(text.slice(0, idx), 'utf8');
        const byteEnd = byteStart + Buffer.byteLength(opts.footerUrl, 'utf8');
        return { text, linkRange: { byteStart, byteEnd, uri: opts.footerUrl } };
      }
      return { text };
    }
  }
  return { text: truncateGraphemes(header, MAX_GRAPHEMES) };
}

function buildReply(rank: number, h: Highlight): Reply {
  const handle = h.screenName;
  const prefix = `${rank}. `;
  const mention = `@${handle}`;
  const cleanSnippet = cleanText(h.text).replace(/\s+/g, ' ').trim();

  let text = `${prefix}${mention}`;
  let fullText = text;
  if (cleanSnippet.length > 0) {
    const head = `${prefix}${mention} — `;
    const headLen = graphemeLength(head);
    const snippetBudget = MAX_GRAPHEMES - headLen;
    const snippet = truncateGraphemes(cleanSnippet, snippetBudget);
    text = `${head}${snippet}`;
    fullText = `${head}${cleanSnippet}`;
  }
  return { text, fullText, handle, embedUri: h.url, mentions: findMentions(text), links: linksShownIn(text, fullText) };
}

export function renderThread(
  highlights: Highlight[],
  isoDate: string,
  opts: RenderThreadOpts = {},
): ThreadDraft {
  if (highlights.length !== 3) {
    throw new Error(`renderThread: expected exactly 3 highlights, got ${highlights.length}`);
  }
  const date = longDateIn(localeForPublisherList(opts.list ?? 'fr'), isoDate);
  const lead = buildLead(date, opts);
  const replies = highlights.map((h, i) => buildReply(i + 1, h));
  for (const r of replies) {
    if (graphemeLength(r.text) > MAX_GRAPHEMES) {
      throw new Error(`renderThread: reply ${r.handle} exceeds 300 graphemes (${graphemeLength(r.text)})`);
    }
  }
  return { lead, replies, ...(opts.newsletterUrl ? { closing: buildClosing(opts.newsletterUrl, opts.list ?? 'fr') } : {}) };
}

function buildClosing(url: string, list: PublisherList): { text: string; linkRange: LinkRange } {
  const text = SUBSCRIBE[list](url);
  const byteStart = Buffer.byteLength(text.slice(0, text.lastIndexOf(url)), 'utf8');
  return { text, linkRange: { byteStart, byteEnd: byteStart + Buffer.byteLength(url, 'utf8'), uri: url } };
}
