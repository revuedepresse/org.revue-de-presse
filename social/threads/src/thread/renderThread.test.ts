import { describe, expect, it } from 'vitest';

import type { PublisherList, Sidecar } from '@revue-de-presse/social-shared/sidecar';

import { fits, PostTooLong } from './fit.ts';
import { LISTED_ITEMS, MIN_LISTED, renderDailyPost, renderThread, ThreadTooShort } from './renderThread.ts';

const publication = (rank: number, screenName: string, text: string) => ({
  rank,
  screenName,
  publicationId: `id-${rank}`,
  url: `https://bsky.app/profile/${screenName}/post/${rank}`,
  text,
  date: '2026-12-27T11:42:51+00:00',
});

const sidecar = (
  list: PublisherList = 'fr',
  texts: string[] = ['Première enquête', 'Deuxième enquête', 'Troisième enquête'],
  handles: string[] = ['lemonde.fr', 'mediapart.fr', 'humanite.fr'],
): Sidecar => ({
  version: 1,
  date: '2026-12-27',
  list,
  ranking: 'reposts',
  photographed: texts.map((text, i) => publication(i + 1, handles[i] ?? `outlet${i}.fr`, text)),
});

const opts = {
  videoUrl: 'https://revue-de-presse.org/video.mp4',
  dayUrl: 'https://revue-de-presse.org/actualites-du-27-12-2026',
  appUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse',
  newsletterUrl: 'https://revue-de-presse.org/lettre-quotidienne',
};

const membersUrl = 'https://coop-medias.org/les-medias-independants/';

const accounts = [
  { publisherHandle: 'lemonde.fr', username: 'lemondefr' },
  { publisherHandle: 'artefr.bsky.social', username: 'artefr' },
];

const urlsIn = (text: string): string[] => text.match(/https?:\/\/\S+/g) ?? [];

describe('renderThread', () => {
  it('renders seven posts: a root, three items, and three closings', () => {
    const posts = renderThread(sidecar(), opts);

    expect(posts).toHaveLength(7);
    expect(posts[0].text).toContain('27 décembre 2026');
    expect(posts[0].text).toContain(opts.appUrl);
    expect(posts[4].text).toContain(opts.dayUrl);
    expect(posts[5].text).toContain(opts.appUrl);
  });

  it('carries the video on the root alone', () => {
    const posts = renderThread(sidecar(), opts);

    expect(posts[0].videoUrl).toBe(opts.videoUrl);
    expect(posts.slice(1).filter((p) => 'videoUrl' in p)).toEqual([]);
  });

  it('gives each item its rank and its hour in the edition\'s own zone', () => {
    const fr = renderThread(sidecar('fr'), opts);
    const us = renderThread(sidecar('us'), opts);

    expect(fr.slice(1, 4).map((p) => p.text.split(' — ')[0])).toEqual(['1. 12:42', '2. 12:42', '3. 12:42']);
    expect(us[1].text.split(' — ')[0].replace(/\s/g, ' ')).toBe('1. 6:42 AM');
  });

  it('mentions an outlet whose account is vetted, and only in its own reply', () => {
    const posts = renderThread(sidecar(), { ...opts, accounts });

    expect(posts[1].text).toContain('— @lemondefr\n');
    expect(posts.filter((p) => p.text.includes('@lemondefr'))).toEqual([posts[1]]);
  });

  it('writes no mention for an outlet with no vetted account', () => {
    const posts = renderThread(sidecar(), { ...opts, accounts });

    expect(posts[2].text).toBe(
      '2. 12:42 — Mediapart\nhttps://bsky.app/profile/mediapart.fr/post/2\n\nDeuxième enquête',
    );
  });

  it('never turns an at sign or a hash from a snippet into a mention or a tag', () => {
    const posts = renderThread(sidecar('fr', ['Selon @lemonde.fr, #Gaza (@afp)', 'b', 'c']), opts);

    expect(posts[1].text.split('\n\n')[1]).toBe('Selon lemonde.fr, Gaza (afp)');
  });

  it('leaves a decimal ratio in a snippet alone', () => {
    const posts = renderThread(sidecar('us', ['Rated 3.5/5 by critics', 'b', 'c']), opts);

    expect(posts[1].text.split('\n\n')[1]).toBe('Rated 3.5/5 by critics');
  });

  it('cleans the escaped text the API stores', () => {
    const posts = renderThread(
      sidecar('fr', ['"Coup d\\\'Etat : l\\\'agression\\nse poursuit"', 'b', 'c']),
      opts,
    );

    expect(posts[1].text.split('\n\n')[1]).toBe("Coup d'Etat : l'agression se poursuit");
  });

  it.each(['', '   \n ', '""', 'https://www.humanite.fr/article'])(
    'renders an item whose text is empty as rank, time and mention, with no dangling dash (%j)',
    (text) => {
      const posts = renderThread(sidecar('fr', [text, 'b', 'c']), { ...opts, accounts });

      expect(posts[1].text).toBe('1. 12:42 — @lemondefr\nhttps://bsky.app/profile/lemonde.fr/post/1');
    },
  );

  it('renders a handle that is not a domain', () => {
    const data = sidecar('fr', ['a', 'b', 'c'], ['artefr.bsky.social']);

    const vetted = renderThread(data, { ...opts, accounts })[1].text;
    const unvetted = renderThread(data, opts)[1].text;

    expect(vetted.split('\n')[0]).toBe('1. 12:42 — @artefr');
    expect(unvetted.split('\n')[0]).toBe('1. 12:42 — ARTE');
  });

  it('keeps the coop-medias members link in the reply that carries the day page', () => {
    const posts = renderThread(sidecar('coop-medias'), { ...opts, membersUrl });

    expect(urlsIn(posts[4].text)).toEqual([opts.dayUrl, membersUrl]);
    expect(posts.filter((p) => p.text.includes(membersUrl))).toEqual([posts[4]]);
    expect(renderThread(sidecar('fr'), { ...opts, membersUrl })[4].text).not.toContain(membersUrl);
  });

  it('puts the newsletter in the last post', () => {
    const posts = renderThread(sidecar(), opts);

    expect(posts[6].text).toContain(opts.newsletterUrl);
    expect(posts.filter((p) => p.text.includes(opts.newsletterUrl))).toEqual([posts[6]]);
  });

  it.each(['fr', 'coop-medias', 'us'] as const)('fits every post it returns (%s)', (list) => {
    const long = 'Une enquête très détaillée à propos des élections '.repeat(40);

    const posts = renderThread(sidecar(list, [long, long, long]), { ...opts, membersUrl });

    expect(posts.filter((p) => !fits(p.text))).toEqual([]);
    const snippet = posts[1].text.split('\n\n')[1];
    expect(snippet.endsWith('…')).toBe(true);
    expect(long.startsWith(`${snippet.slice(0, -1)} `)).toBe(true);
  });

  it('refuses a fixed part that cannot fit', () => {
    expect(() => renderThread(sidecar(), { ...opts, dayUrl: `https://x.test/${'a'.repeat(500)}` })).toThrow(
      PostTooLong,
    );
  });

  it('throws ThreadTooShort when the sidecar names fewer publications than it details', () => {
    const two = sidecar('fr', ['a', 'b']);

    expect(() => renderThread(two, opts)).toThrow(ThreadTooShort);
    expect(() => renderThread(two, opts)).toThrow(/2 .*3/);
    expect(renderThread(two, { ...opts, detailed: 2 })).toHaveLength(6);
  });

  it('counts a URL inside a snippet against the post\'s five', () => {
    const text =
      'Lire https://a.example/x et www.b.example ainsi que c.example/y https://d.example https://e.example : https://f.example';

    const posts = renderThread(sidecar('fr', [text, 'b', 'c']), opts);

    expect(urlsIn(posts[1].text)).toEqual(['https://bsky.app/profile/lemonde.fr/post/1']);
    expect(posts[1].text.split('\n\n')[1]).toBe('Lire et ainsi que');
  });

  it('keeps the item\'s own URL ahead of a bare domain in its snippet', () => {
    const posts = renderThread(sidecar('fr', ['Selon Reporterre.net, rien', 'b', 'c']), opts);
    const post = posts[1].text;

    expect(post.indexOf('https://bsky.app/')).toBeLessThan(post.indexOf('Reporterre.net'));
  });

  it('counts bare domains against the post\'s five, cutting the snippet before the one too many', () => {
    const snippetOf = (text: string): string =>
      renderThread(sidecar('fr', [text, 'b', 'c']), opts)[1].text.split('\n\n')[1];

    expect(snippetOf('Voir a.fr, b.fr, c.fr, d.fr puis encore A.fr')).toBe('Voir a.fr, b.fr, c.fr, d.fr puis encore A.fr');
    expect(snippetOf('Voir a.fr, b.fr, c.fr, d.fr puis lemonde.fr ensuite')).toBe('Voir a.fr, b.fr, c.fr, d.fr puis…');
  });

  it('writes no domain ahead of the item\'s own URL for an outlet unknown by name', () => {
    const post = renderThread(sidecar('us', ['a', 'b', 'c'], ['bbc.co.uk']), opts)[1].text;

    expect(post.split('\n')[0].split(' — ')[1]).toBe('bbc co');
  });

  const snippetOf = (text: string, extra: object = {}): string =>
    renderThread(sidecar('fr', [text, 'b', 'c']), { ...opts, ...extra })[1].text.split('\n\n')[1];

  it('takes www. for a link only where a word starts', () => {
    expect(snippetOf('Awww... non')).toBe('Awww... non');
    expect(snippetOf('Www... non')).toBe('Www... non');
  });

  it('leaves no trailing separator or doubled ellipsis where it trims', () => {
    for (const tail of [' —', ' –', ' |', ' :', ' (', ' «', '…', ' …']) {
      expect(snippetOf(`Voir a.fr, b.fr, c.fr, d.fr${tail} e.fr ensuite`)).toBe('Voir a.fr, b.fr, c.fr, d.fr…');
    }
  });

  it.each([
    ['Un scandale (https://a.example/x)', 'Un scandale'],
    ['Un scandale [https://a.example/x].', 'Un scandale'],
    ['Un scandale (voir https://a.example/x) ici', 'Un scandale (voir) ici'],
    ['Un scandale (https://a.example/A_(b)) ici', 'Un scandale ici'],
    ['« Lire » → https://a.example/x', '« Lire »'],
    ['« Lire https://a.example/x » ici', '« Lire » ici'],
    ['Lire 👉 https://a.example/x', 'Lire'],
  ])('leaves no orphan bracket or arrow where a link was (%s)', (text, expected) => {
    expect(snippetOf(text)).toBe(expected);
  });

  it('counts a dotted username among the post\'s five links', () => {
    const dotted = { accounts: [{ publisherHandle: 'lemonde.fr', username: 'le.monde' }] };

    expect(snippetOf('Voir a.fr b.fr c.fr puis d.fr ensuite', dotted)).toBe('Voir a.fr b.fr c.fr puis…');
  });

  it('passes the topic tag as a parameter, never inside the text', () => {
    for (const [list, tag] of [['fr', 'RevueDePresse'], ['coop-medias', 'RevueDePresse'], ['us', 'PressReview']] as const) {
      const posts = renderThread(sidecar(list, ['#Une', '#Deux', '#Trois']), { ...opts, membersUrl });

      expect(posts.filter((p) => p.text.includes('#'))).toEqual([]);
      expect(new Set(posts.map((p) => p.topicTag))).toEqual(new Set([tag]));
    }
  });
});

describe('renderDailyPost', () => {
  const ten = (): Sidecar =>
    sidecar(
      'fr',
      Array.from({ length: 10 }, (_, i) => `Enquête ${i + 1}`),
      Array.from({ length: 10 }, (_, i) => `outlet${i + 1}.fr`),
    );

  it('names every outlet of the top 10 in one post that fits', () => {
    const post = renderDailyPost(ten(), opts);

    expect(fits(post.text)).toBe(true);
    expect(post.videoUrl).toBe(opts.videoUrl);
    for (let rank = 1; rank <= LISTED_ITEMS; rank += 1) {
      expect(post.text).toContain(`${rank}. outlet${rank}`);
    }
    expect(post.text).toContain(opts.appUrl);
    expect(post.text).toContain(opts.dayUrl);
  });

  it('mentions a vetted outlet and names an unvetted one', () => {
    const post = renderDailyPost(sidecar(), { ...opts, accounts });

    expect(post.text).toContain('@lemondefr');
    expect(post.text).toContain('Mediapart');
  });

  it('shortens the roster rather than refuse when the names overflow', () => {
    const long = Array.from({ length: 10 }, (_, i) => `${'outlet-with-a-very-long-handle'.repeat(2)}-${i}.fr`);
    const post = renderDailyPost(sidecar('fr', long.map((_, i) => `Enquête ${i}`), long), opts);

    expect(fits(post.text)).toBe(true);
    expect(post.text).toContain('1. ');
  });

  it('counts in the lead only the outlets it actually names', () => {
    const post = renderDailyPost(ten(), { ...opts, listed: 4 });

    expect(post.text).toContain('Les 4 médias');
    expect(post.text).not.toContain('5. ');
  });

  it('refuses a day too short to be a top 10', () => {
    const short = sidecar('fr', ['Seule enquête'], ['lemonde.fr']);

    expect(() => renderDailyPost(short, opts)).toThrow(ThreadTooShort);
    expect(MIN_LISTED).toBe(3);
  });
});
