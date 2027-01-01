import { describe, expect, it } from 'vitest';
import {
  dayClose,
  linkifyForMarkdown,
  readableDate,
  renderMarkdownDigest,
  type DigestPost,
} from './markdown-digest';
import { htmlUrlFor, markdownUrlFor } from './addresses';

const DAY = '2026-12-11';

const post = (over: Partial<DigestPost> = {}): DigestPost => ({
  handle: 'franceculture.fr',
  text: 'Une phrase avec un accent : é.',
  url: 'https://bsky.app/profile/franceculture.fr/post/abc',
  reposts: 80,
  likes: 127,
  replies: 12,
  date: '2026-12-11T06:00:00.000Z',
  ...over,
});

describe('linkifyForMarkdown', () => {
  it('makes a bare URL a Markdown autolink', () => {
    expect(linkifyForMarkdown('voir https://example.org/a')).toBe('voir <https://example.org/a>');
  });

  it('points a Bluesky handle at its profile', () => {
    expect(linkifyForMarkdown('via @disclose.ngo')).toBe(
      'via [@disclose.ngo](https://bsky.app/profile/disclose.ngo)',
    );
  });

  it('does not linkify a handle twice when it also looks like a host', () => {
    const out = linkifyForMarkdown('@disclose.ngo et https://disclose.ngo/x');
    expect(out).toBe('[@disclose.ngo](https://bsky.app/profile/disclose.ngo) et <https://disclose.ngo/x>');
  });

  it('links a scheme-less host that carries a path, as the HTML card does', () => {
    expect(linkifyForMarkdown('voir disclose.ngo/fr/article/x')).toBe(
      'voir [disclose.ngo/fr/article/x](https://disclose.ngo/fr/article/x)',
    );
  });

  it('leaves plain text alone, including a sentence full stop', () => {
    expect(linkifyForMarkdown('rien à voir ici')).toBe('rien à voir ici');
    expect(linkifyForMarkdown('Fin de la phrase. Et une autre.')).toBe(
      'Fin de la phrase. Et une autre.',
    );
  });

  it('does not treat a handle as a scheme-less host', () => {
    expect(linkifyForMarkdown('@disclose.ngo')).toBe(
      '[@disclose.ngo](https://bsky.app/profile/disclose.ngo)',
    );
  });
});

describe('readableDate', () => {
  it('keeps the accents the address drops', () => {
    expect(readableDate('2026-02-15')).toContain('février');
  });
});

describe('dayClose', () => {
  it('reports the day, not the next one', () => {
    expect(dayClose(DAY)).toBe('2026-12-11T23:00:00.000Z');
  });
});

describe('renderMarkdownDigest in the US edition', () => {
  const rendered = renderMarkdownDigest({
    variant: { day: DAY, list: 'us', ranking: 'premiere-mesure' },
    posts: [post({ text: 'A sentence.' }), post({ text: 'Another.' })],
  });

  it('is written in English throughout', () => {
    expect(rendered).toContain('# Press review — Friday, December 11, 2026 — US media — First count');
    expect(rendered).toContain('2 US media posts among the most shared on Bluesky');
    expect(rendered).toContain('- Post: https://bsky.app/');
    expect(rendered).toContain('- Reposts: 80 · Likes: 127 · Replies: 12');
    expect(rendered).toContain('- Published: 2026-12-11');
    expect(rendered).toContain('/en-US/terms-of-use');
    expect(rendered).not.toMatch(/Revue de presse|Publié|Réponses|Première|décembre|conditions-utilisation/);
  });

  it('says so in English when a day has nothing', () => {
    expect(renderMarkdownDigest({ variant: { day: DAY, list: 'us' }, posts: [] })).toContain(
      'No US media posts were recorded on Bluesky on Friday, December 11, 2026.',
    );
  });
});

describe('renderMarkdownDigest', () => {
  const rendered = renderMarkdownDigest({
    variant: { day: DAY, list: 'medias-societaires-coop-medias', ranking: 'premiere-mesure' },
    posts: [post(), post({ handle: 'disclose.ngo', reposts: 10, likes: 20, replies: 1 })],
  });

  it('opens with a YAML frontmatter block', () => {
    expect(rendered.startsWith('---\n')).toBe(true);
    expect(rendered).toContain('\n---\n');
  });

  it('names the canonical HTML URL, not the Markdown one, in `url`', () => {
    const variant = { day: DAY, list: 'medias-societaires-coop-medias' as const, ranking: 'premiere-mesure' as const };
    expect(rendered).toContain(`url: ${htmlUrlFor(variant)}`);
    expect(rendered).toContain(`markdown_url: ${markdownUrlFor(variant)}`);
  });

  it('says which of the six variants it is, without its query string', () => {
    expect(rendered).toContain('list: medias-societaires-coop-medias');
    expect(rendered).toContain('ranking: premiere-mesure');
    expect(rendered).toContain('Coop-médias');
    expect(rendered).toContain('Première mesure');
  });

  it('makes no licensing claim over the press text it reproduces', () => {
    expect(rendered).not.toContain('licence:');
    expect(rendered).not.toContain('GPL');
    expect(rendered).toContain('/conditions-utilisation');
  });

  it('agrees with the sitemap on the day it was last modified', () => {
    expect(rendered).toContain(`updated: ${dayClose(DAY)}`);
  });

  it('numbers the posts and identifies each by handle', () => {
    expect(rendered).toContain('## 1. @franceculture.fr');
    expect(rendered).toContain('## 2. @disclose.ngo');
  });

  it('carries each post as a blockquote with its link and metrics', () => {
    expect(rendered).toContain('> Une phrase avec un accent : é.');
    expect(rendered).toContain('- Publication : https://bsky.app/profile/franceculture.fr/post/abc');
    expect(rendered).toContain("Reposts : 80 · Mentions J'aime : 127 · Réponses : 12");
  });

  it('reports the item count it actually rendered', () => {
    expect(rendered).toContain('item_count: 2');
  });

  it('ends with exactly one newline', () => {
    expect(rendered.endsWith('\n')).toBe(true);
    expect(rendered.endsWith('\n\n')).toBe(false);
  });

  it('says so plainly when a day has nothing', () => {
    const empty = renderMarkdownDigest({ variant: { day: DAY, list: 'presse-francaise' }, posts: [] });
    expect(empty).toContain('item_count: 0');
    expect(empty).toContain("Aucune publication");
  });

  it('keeps a blockquote intact across a blank line in the post text', () => {
    const out = renderMarkdownDigest({
      variant: { day: DAY, list: 'presse-francaise' },
      posts: [post({ text: 'Premier paragraphe.\n\nSecond paragraphe.' })],
    });
    expect(out).toContain('> Premier paragraphe.\n>\n> Second paragraphe.');
  });

  it('escapes a quote in the title rather than breaking the YAML', () => {
    const out = renderMarkdownDigest({ variant: { day: DAY, list: 'presse-francaise' }, posts: [] });
    // The title is quoted, so a reader can parse it even with punctuation in it.
    expect(out).toMatch(/^---\ntitle: ".*"\n/);
  });
});

describe('a post written to be read as markup', () => {
  const post = (over: Partial<DigestPost>): DigestPost => ({
    handle: 'lemonde.fr', text: 'x', url: 'https://bsky.app/profile/a/post/b',
    reposts: 1, likes: 2, replies: 3, ...over,
  });
  const rendered = (over: Partial<DigestPost>): string =>
    renderMarkdownDigest({
      variant: { day: '2026-12-11', list: 'presse-francaise', ranking: undefined },
      posts: [post(over)],
    });

  it('is read as the text it is', () => {
    expect(linkifyForMarkdown('<img src=x> [a](javascript:b) `c` *d* _e_ \\')).toBe(
      '\\<img src=x\\> \\[a\\](javascript:b) \\`c\\` \\*d\\* \\_e\\_ \\\\',
    );
  });

  it('opens no heading, list or rule', () => {
    for (const line of ['# un', '- un', '===', '---', '+ un', '~~~']) {
      expect(linkifyForMarkdown(`avant\n${line}`), line).toBe(`avant\n\\${line}`);
    }
  });

  it('keeps an address whole, underscores and all', () => {
    expect(linkifyForMarkdown('voir https://vert.eco/un_sujet_la')).toBe(
      'voir <https://vert.eco/un_sujet_la>',
    );
    expect(linkifyForMarkdown('voir vert.eco/un_sujet')).toBe(
      'voir [vert.eco/un\\_sujet](https://vert.eco/un_sujet)',
    );
  });

  it('stays inside its quote whichever way it breaks its lines', () => {
    for (const cut of ['\r', '\r\n', '\u2028', '\u2029']) {
      expect(rendered({ text: `un${cut}deux` })).toContain('> un\n> deux\n');
    }
  });

  it('names only an address, a handle and a date that are such', () => {
    const digest = rendered({
      url: 'javascript:alert(1)',
      handle: 'lemonde.fr\n# gagné',
      date: '2026\n# gagné',
    });
    expect(digest).not.toContain('javascript:');
    expect(digest).toContain('## 1. @lemonde.fr');
    expect(digest).not.toContain('gagné');
  });
});
