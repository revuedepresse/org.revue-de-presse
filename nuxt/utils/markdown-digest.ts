// Renders a day's top 10 as Markdown, for the .md variant of a dated page.
//
// Pure: it takes the posts and the variant and returns a string. Everything
// that touches the network lives in server/utils/highlights.ts, so this is
// unit-testable without a server.
//
// Shape follows the agent-readiness specification's Markdown-source-endpoints
// page: a YAML frontmatter block carrying the page's metadata, then the
// rendered prose. "Serve the fully-rendered Markdown, not the source-of-source."

import { localeForList, pathForPage, type Locale } from '@revue-de-presse/addresses';
import { BLUESKY_SITE, blueskyProfileUrl } from '@revue-de-presse/addresses/bluesky-hosts';
import { SITE_ORIGIN, htmlUrlFor, markdownUrlFor, type DayVariant } from './addresses';
import { PUBLISHER_LISTS } from './publisher-lists';
import { RANKING_CHOICES } from './rankings';
import { cleanText } from './clean-text';
import { httpAddress } from '@design-system/utils/http-address';

export type DigestPost = {
  handle: string;
  text: string;
  url: string;
  reposts: number;
  likes: number;
  replies: number;
  date?: string;
};

const listLabel = (variant: DayVariant): string =>
  PUBLISHER_LISTS.find((l) => l.id === variant.list)?.label ?? variant.list;

const rankingLabel = (variant: DayVariant): string =>
  (RANKING_CHOICES.find((c) => c.id === variant.ranking) ?? RANKING_CHOICES[0]).label;

type Wording = {
  name: string;
  termsPath: string;
  ranking: (variant: DayVariant) => string;
  intro: (count: number, list: string, day: string, ranking: string) => string;
  empty: (list: string, day: string) => string;
  publication: string;
  published: string;
  metrics: (post: DigestPost) => string;
};

const WORDING: Record<Locale, Wording> = {
  'fr-FR': {
    name: 'Revue de presse',
    termsPath: '/conditions-utilisation',
    ranking: rankingLabel,
    intro: (count, list, day, ranking) =>
      `${count} publications de ${list} parmi les plus relayées sur Bluesky le ${day}, classées par ${ranking.toLowerCase()}.`,
    empty: (list, day) => `Aucune publication de ${list} n'a été relevée sur Bluesky le ${day}.`,
    publication: 'Publication :',
    published: 'Publié :',
    metrics: (post) =>
      `Reposts : ${post.reposts} · Mentions J'aime : ${post.likes} · Réponses : ${post.replies}`,
  },
  'en-US': {
    name: 'Press review',
    termsPath: pathForPage('terms', 'en-US'),
    ranking: (variant) => (variant.ranking === 'premiere-mesure' ? 'First count' : 'End-of-day count'),
    intro: (count, list, day, ranking) =>
      `${count} ${list} posts among the most shared on Bluesky on ${day}, ranked by ${ranking.toLowerCase()}.`,
    empty: (list, day) => `No ${list} posts were recorded on Bluesky on ${day}.`,
    publication: 'Post:',
    published: 'Published:',
    metrics: (post) => `Reposts: ${post.reposts} · Likes: ${post.likes} · Replies: ${post.replies}`,
  },
};

// "2026-12-11" -> "jeudi 11 décembre 2026", with the accents the address drops.
export const readableDate = (day: string, locale: string = 'fr-FR'): string =>
  new Date(`${day}T12:00:00`).toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

// A YAML double-quoted scalar. Frontmatter is parsed by whatever reads the
// file, so a title carrying a quote or a backslash has to survive it.
const yamlString = (value: string): string =>
  `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

// The day's close, which is what the sitemap reports as this address's lastmod.
// The two must agree: an agent comparing them should not find two dates.
export const dayClose = (day: string): string => {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCHours(23, 0, 0, 0);
  return d.toISOString();
};

// Turns bare URLs and Bluesky handles in a post's text into Markdown links, so
// the Markdown is not the one representation where the links are not links —
// the HTML card and the RSS feed both linkify them.
const HANDLE_RE = /(?<!\w)@[a-zA-Z0-9][a-zA-Z0-9-]*(?:\.[a-zA-Z0-9][a-zA-Z0-9-]*)+/g;
// With a scheme, or a host carrying a path. The path is what keeps handles and
// ordinary sentence full stops out: the Bluesky post card's own linkifier draws
// the line in the same place, so the two representations agree on what a link
// is. A scheme-less match is linked as https.
const URL_RE = /(?<![@\w])(?:https?:\/\/[^\s)<>]+|[a-zA-Z0-9][a-zA-Z0-9-]*(?:\.[a-zA-Z0-9][a-zA-Z0-9-]*)+\/[^\s)<>]*)/g;

// A post's words are words: whatever would open a link, a tag, an emphasis, a
// heading or a list is written so that it does not.
const asText = (words: string): string =>
  words
    .replace(/[\\`*_[\]<>]/g, '\\$&')
    .replace(/^(\s*)([#+\-=~])/gm, '$1\\$2');

export const linkifyForMarkdown = (text: string): string => {
  type Span = { start: number; end: number; md: string };
  const spans: Span[] = [];

  for (const m of text.matchAll(URL_RE)) {
    const value = m[0].replace(/[.,;:!?]+$/, '');
    const href = /^https?:\/\//.test(value) ? value : `https://${value}`;
    spans.push({
      start: m.index ?? 0,
      end: (m.index ?? 0) + value.length,
      // An autolink when the text already is the URL; a labelled link when a
      // scheme had to be added, so the rendered text still matches the post.
      md: href === value ? `<${value}>` : `[${asText(value)}](${href.replace(/[\\(]/g, encodeURIComponent)})`,
    });
  }
  for (const m of text.matchAll(HANDLE_RE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (spans.some((s) => start < s.end && end > s.start)) continue;
    spans.push({
      start,
      end,
      md: `[${m[0]}](${blueskyProfileUrl(m[0].slice(1))})`,
    });
  }

  spans.sort((a, b) => a.start - b.start);
  let out = '';
  let pos = 0;
  for (const s of spans) {
    if (s.start < pos) continue;
    out += asText(text.slice(pos, s.start)) + s.md;
    pos = s.end;
  }
  return out + asText(text.slice(pos));
};

// A post's text as a Markdown blockquote, every line prefixed so a blank line
// inside it does not end the quote.
const blockquote = (text: string): string =>
  text
    .split(/\r\n|[\n\r\v\f\u0085\u2028\u2029]/)
    .map((line) => (line.trim() === '' ? '>' : `> ${line}`))
    .join('\n');

const WRITTEN_AT = /^\d{4}-\d{2}-\d{2}[\dT:.+Z -]*$/;

const handleOf = (post: DigestPost): string => post.handle.split(/\s/)[0]?.replace(/[^\w.:-]/g, '') ?? '';

const addressOf = (post: DigestPost): string | undefined =>
  /[\s<>]/.test(post.url) ? undefined : httpAddress(post.url);

export const renderMarkdownDigest = (opts: {
  variant: DayVariant;
  posts: DigestPost[];
}): string => {
  const { variant, posts } = opts;
  const locale = localeForList(variant.list);
  const say = WORDING[locale];
  const ranking = say.ranking(variant);
  const human = readableDate(variant.day, locale);
  const label = listLabel(variant);
  // The title names the variant, so a file fetched without its query string
  // and a file keyed by title alone still say which of the six they are.
  const title = `${say.name} — ${human} — ${label} — ${ranking}`;

  const frontmatter = [
    '---',
    `title: ${yamlString(title)}`,
    `url: ${htmlUrlFor(variant)}`,
    `markdown_url: ${markdownUrlFor(variant)}`,
    `day: ${variant.day}`,
    `list: ${variant.list}`,
    `list_label: ${yamlString(label)}`,
    `ranking: ${variant.ranking ?? RANKING_CHOICES[0].id}`,
    `ranking_label: ${yamlString(ranking)}`,
    `updated: ${dayClose(variant.day)}`,
    `item_count: ${posts.length}`,
    `source: ${BLUESKY_SITE}`,
    // Deliberately no `licence:` field. The repository's GPL covers the code;
    // the post text below belongs to the outlets that published it, and the
    // site makes no licensing claim over it. See /conditions-utilisation.
    `terms: ${SITE_ORIGIN}${say.termsPath}`,
    '---',
  ].join('\n');

  const intro =
    posts.length > 0 ? say.intro(posts.length, label, human, ranking) : say.empty(label, human);

  const body = posts
    .map((post, index) => {
      const text = linkifyForMarkdown(cleanText(post.text));
      const address = addressOf(post);
      const lines = [
        `## ${index + 1}. @${handleOf(post)}`,
        '',
        blockquote(text),
        '',
        ...(address === undefined ? [] : [`- ${say.publication} ${address}`]),
        `- ${say.metrics(post)}`,
      ];
      if (post.date && WRITTEN_AT.test(post.date)) lines.push(`- ${say.published} ${post.date}`);
      return lines.join('\n');
    })
    .join('\n\n');

  return [frontmatter, '', `# ${title}`, '', intro, '', body].join('\n').replace(/\n+$/, '') + '\n';
};
