import { describe, expect, it } from 'vitest';
import { renderThread, graphemeLength, linksShownIn, truncateGraphemes } from '../src/renderThread.ts';
import type { Highlight, LinkRange } from '../src/types.ts';

const H = (i: number, screen = `outlet${i}.bsky.social`, text = `Headline ${i}`): Highlight => ({
  screenName: screen,
  publicationId: `pub-${i}`,
  url: `https://example.org/article/${i}`,
  text,
  date: '2026-05-22',
});

const SAMPLE = [H(1), H(2), H(3)];
const OPTS = { footerUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse', hashtag: '#RevueDePresse' };

describe('renderThread', () => {
  it('throws when given !=3 highlights', () => {
    expect(() => renderThread([], '2026-05-22', OPTS)).toThrow(/exactly 3/i);
    expect(() => renderThread([H(1), H(2)], '2026-05-22', OPTS)).toThrow(/exactly 3/i);
    expect(() => renderThread([H(1), H(2), H(3), H(4) as Highlight], '2026-05-22', OPTS)).toThrow(/exactly 3/i);
  });

  it('lead post contains the French header with the formatted date', () => {
    const d = renderThread(SAMPLE, '2026-05-22', OPTS);
    expect(d.lead.text).toContain('Top 3 des publications de presse parmi les plus relayées sur Bluesky le 22 mai 2026 :');
    expect(d.lead.text).toContain("Installez l'application depuis votre téléphone Android : https://play.google.com/store/apps/details?id=org.revue_2_presse");
    expect(d.lead.text).toContain('#RevueDePresse');
  });

  it('drops the hashtag then the footer if the lead overflows 300 graphemes', () => {
    const longFooter = 'https://example.org/' + 'x'.repeat(300);
    const d = renderThread(SAMPLE, '2026-05-22', { footerUrl: longFooter, hashtag: '#RevueDePresse' });
    expect(graphemeLength(d.lead.text)).toBeLessThanOrEqual(300);
    expect(d.lead.text).toContain('Top 3');
  });

  it('renders 3 replies with rank + @handle + snippet', () => {
    const d = renderThread(SAMPLE, '2026-05-22', OPTS);
    expect(d.replies).toHaveLength(3);
    expect(d.replies[0].text.startsWith('1. @outlet1.bsky.social — ')).toBe(true);
    expect(d.replies[1].text.startsWith('2. @outlet2.bsky.social — ')).toBe(true);
    expect(d.replies[2].text.startsWith('3. @outlet3.bsky.social — ')).toBe(true);
  });

  it('does NOT include the URL in the reply text', () => {
    const d = renderThread(SAMPLE, '2026-05-22', OPTS);
    for (const r of d.replies) expect(r.text).not.toContain('https://');
  });

  it('exposes the raw handle, embedUri, and outlet mention byte-range per reply', () => {
    const d = renderThread([H(1, 'lemonde.fr'), H(2), H(3)], '2026-05-22', OPTS);
    expect(d.replies[0].handle).toBe('lemonde.fr');
    expect(d.replies[0].embedUri).toBe('https://example.org/article/1');
    const text = d.replies[0].text;
    const buf = Buffer.from(text, 'utf8');
    const outlet = d.replies[0].mentions[0];
    const slice = buf.slice(outlet.byteStart, outlet.byteEnd).toString('utf8');
    expect(slice).toBe('@lemonde.fr');
  });

  it('computes mention byte offsets in UTF-8 BYTES, not UTF-16 code units', () => {
    const d = renderThread([H(1, 'lemonde.fr', 'élu président'), H(2), H(3)], '2026-05-22', OPTS);
    const outlet = d.replies[0].mentions[0];
    expect(outlet.byteStart).toBe(3);                                   // "1. " is 3 ASCII bytes
    expect(outlet.byteEnd - outlet.byteStart).toBe('@lemonde.fr'.length); // 11 ASCII bytes
  });

  it('truncates the snippet to keep every reply ≤300 graphemes', () => {
    const big = 'mot '.repeat(200);
    const d = renderThread([H(1, 'x.bsky.social', big), H(2), H(3)], '2026-05-22', OPTS);
    for (const r of d.replies) expect(graphemeLength(r.text)).toBeLessThanOrEqual(300);
    expect(d.replies[0].text.endsWith('…')).toBe(true);
  });

  it('renders the reply without snippet when text is empty', () => {
    const d = renderThread([H(1, 'x.bsky.social', ''), H(2), H(3)], '2026-05-22', OPTS);
    expect(d.replies[0].text).toBe('1. @x.bsky.social');
  });

  it('detects in-body @handles in addition to the outlet mention', () => {
    // Real-world repro: bsky.app/profile/revue-de-presse.org/post/3mmq2ijlpxv2b
    // had `@blast-info.fr` faceted but `@ferielalouti.bsky.social` plain text.
    const t = 'Alors qu’une plainte est en préparation. Par @ferielalouti.bsky.social.';
    const d = renderThread([H(1, 'blast-info.fr', t), H(2), H(3)], '2026-05-22', OPTS);
    const reply = d.replies[0];
    expect(reply.mentions).toHaveLength(2);
    const buf = Buffer.from(reply.text, 'utf8');
    expect(reply.mentions[0].handle).toBe('blast-info.fr');
    expect(reply.mentions[0].byteStart).toBe(3);
    expect(buf.slice(reply.mentions[0].byteStart, reply.mentions[0].byteEnd).toString('utf8')).toBe('@blast-info.fr');
    expect(reply.mentions[1].handle).toBe('ferielalouti.bsky.social');
    expect(buf.slice(reply.mentions[1].byteStart, reply.mentions[1].byteEnd).toString('utf8')).toBe('@ferielalouti.bsky.social');
  });

  it('mention byte offsets stay correct past multi-byte chars (em dash) in the snippet', () => {
    // The em dash "—" in the head template is 3 UTF-8 bytes / 1 UTF-16 unit.
    // An in-body mention sitting after it must use a byte offset > its UTF-16 index.
    const t = 'lorem ipsum. cf. @other.bsky.social aujourd’hui.';
    const d = renderThread([H(1, 'lemonde.fr', t), H(2), H(3)], '2026-05-22', OPTS);
    const reply = d.replies[0];
    expect(reply.mentions).toHaveLength(2);
    const buf = Buffer.from(reply.text, 'utf8');
    expect(buf.slice(reply.mentions[1].byteStart, reply.mentions[1].byteEnd).toString('utf8')).toBe('@other.bsky.social');
    expect(reply.mentions[1].byteStart).toBeGreaterThan(reply.text.indexOf('@other.bsky.social'));
  });

  it('ignores bare-word @tokens that are not valid Bluesky handles', () => {
    // "@" followed by a word with no dot (e.g. "@nodot") is not a handle.
    const t = 'voir @nodot et aussi @real.bsky.social pour suite.';
    const d = renderThread([H(1, 'lemonde.fr', t), H(2), H(3)], '2026-05-22', OPTS);
    const reply = d.replies[0];
    expect(reply.mentions.map((m) => m.handle)).toEqual(['lemonde.fr', 'real.bsky.social']);
  });

  it('detects bare https:// URLs in reply body with correct byte ranges', () => {
    // Real-world repro from the same broken thread: reply #1 contained
    // `👉 https://l.mediapart.fr/JGc` rendered as plain text.
    const t = 'Émission à voir en accès libre 👉 https://l.mediapart.fr/JGc';
    const d = renderThread([H(1, 'mediapart.fr', t), H(2), H(3)], '2026-05-22', OPTS);
    const reply = d.replies[0];
    expect(reply.links).toHaveLength(1);
    const { uri, byteStart, byteEnd } = reply.links[0];
    expect(uri).toBe('https://l.mediapart.fr/JGc');
    const buf = Buffer.from(reply.text, 'utf8');
    expect(buf.slice(byteStart, byteEnd).toString('utf8')).toBe(uri);
    // The 👉 emoji (4 UTF-8 bytes) sits before the URL — byte offset must
    // exceed the UTF-16 index of the URL in the text.
    expect(byteStart).toBeGreaterThan(reply.text.indexOf('https://'));
  });

  it('trims trailing sentence punctuation from detected URLs', () => {
    const t = 'cf https://example.org/article. Suite ailleurs.';
    const d = renderThread([H(1, 'lemonde.fr', t), H(2), H(3)], '2026-05-22', OPTS);
    const reply = d.replies[0];
    expect(reply.links).toHaveLength(1);
    expect(reply.links[0].uri).toBe('https://example.org/article');
  });

  it('detects multiple bare URLs in reply body', () => {
    const t = 'voir https://a.example/x et aussi https://b.example/y pour suite';
    const d = renderThread([H(1, 'lemonde.fr', t), H(2), H(3)], '2026-05-22', OPTS);
    const reply = d.replies[0];
    expect(reply.links.map((l) => l.uri)).toEqual(['https://a.example/x', 'https://b.example/y']);
  });

  it('exposes an empty links array when no URL is present in the reply', () => {
    const d = renderThread(SAMPLE, '2026-05-22', OPTS);
    for (const r of d.replies) expect(r.links).toEqual([]);
  });

  it('exposes lead.linkRange covering the footer URL when the footer survives the budget', () => {
    const d = renderThread(SAMPLE, '2026-05-22', OPTS);
    expect(d.lead.linkRange).toBeDefined();
    const { byteStart, byteEnd, uri } = d.lead.linkRange!;
    expect(uri).toBe('https://play.google.com/store/apps/details?id=org.revue_2_presse');
    const buf = Buffer.from(d.lead.text, 'utf8');
    expect(buf.slice(byteStart, byteEnd).toString('utf8')).toBe(uri);
  });

  it('computes lead.linkRange in UTF-8 BYTES (header includes non-ASCII "relayées")', () => {
    const d = renderThread(SAMPLE, '2026-05-22', OPTS);
    const { byteStart, byteEnd, uri } = d.lead.linkRange!;
    // Sanity: the URL sits past the multi-byte header chars, so byteStart MUST exceed the UTF-16 index.
    expect(byteStart).toBeGreaterThan(d.lead.text.indexOf(uri));
    expect(byteEnd - byteStart).toBe(Buffer.byteLength(uri, 'utf8'));
  });

  it('omits lead.linkRange when no footerUrl is provided', () => {
    const d = renderThread(SAMPLE, '2026-05-22', { hashtag: '#RevueDePresse' });
    expect(d.lead.linkRange).toBeUndefined();
  });

  it('omits lead.linkRange when the footer is dropped by the 300-grapheme budget', () => {
    const longFooter = 'https://example.org/' + 'x'.repeat(300);
    const d = renderThread(SAMPLE, '2026-05-22', { footerUrl: longFooter, hashtag: '#RevueDePresse' });
    expect(d.lead.linkRange).toBeUndefined();
    expect(d.lead.text).not.toContain(longFooter);
  });
});

describe('graphemeLength', () => {
  it('counts ASCII chars correctly', () => {
    expect(graphemeLength('hello')).toBe(5);
  });
  it('counts an emoji as 1 grapheme even though it is multi-codepoint', () => {
    expect(graphemeLength('👨‍👩‍👧')).toBe(1);
  });
});

describe('truncateGraphemes (URL-append degradation budget)', () => {
  it('truncates a near-budget reply so a URL suffix still fits in 300 graphemes', () => {
    // Simulate the cron-CLI degradation path: a 297g reply text plus a "\n<url>" suffix.
    const reply = '1. @lemonde.fr — ' + 'mot '.repeat(70).trim(); // ~297g
    const url = 'https://www.lemonde.fr/economie/article/2026/05/22/un-titre-tres-long-here?ref=rss';
    const suffix = `\n${url}`;
    const maxTextLen = 300 - graphemeLength(suffix);
    const truncated = truncateGraphemes(reply, maxTextLen);
    const final = `${truncated}${suffix}`;
    expect(graphemeLength(final)).toBeLessThanOrEqual(300);
    expect(final.endsWith(url)).toBe(true);
    expect(truncated.endsWith('…')).toBe(true);
    // Mention range start (`@lemonde.fr` at byte offset 3) is still intact.
    expect(truncated.startsWith('1. @lemonde.fr')).toBe(true);
  });

  it('returns the input unchanged when it already fits the budget', () => {
    expect(truncateGraphemes('short', 100)).toBe('short');
  });

  it('closes the thread with a dedicated invitation to the newsletter, its link a facet', () => {
    const url = 'https://revue-de-presse.org/lettre-quotidienne';
    const draft = renderThread(SAMPLE, '2026-10-24', { ...OPTS, newsletterUrl: url });
    expect(draft.closing?.text).toBe(
      "Pour recevoir chaque matin le top 10 des médias français par e-mail, inscrivez-vous à la lettre d'information : " + url,
    );
    const { byteStart, byteEnd, uri } = draft.closing!.linkRange;
    expect(uri).toBe(url);
    expect(Buffer.from(draft.closing!.text, 'utf8').subarray(byteStart, byteEnd).toString('utf8')).toBe(url);
    expect(graphemeLength(draft.closing!.text)).toBeLessThanOrEqual(300);
    expect(draft.replies).toHaveLength(3);
  });

  it('has no closing post without a newsletter URL', () => {
    expect(renderThread(SAMPLE, '2026-10-24', OPTS).closing).toBeUndefined();
    expect(renderThread(SAMPLE, '2026-10-24', { ...OPTS, newsletterUrl: '' }).closing).toBeUndefined();
  });

  it('gives Coop-médias its own heading and its own newsletter invitation', () => {
    const url = 'https://revue-de-presse.org/lettre-quotidienne-coop-medias';
    const draft = renderThread(SAMPLE, '2026-10-24', { ...OPTS, list: 'coop-medias', newsletterUrl: url });
    expect(draft.lead.text.startsWith('Top 3 des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le 24 octobre 2026 :')).toBe(true);
    expect(draft.closing?.text).toBe(
      "Pour recevoir chaque matin le top 10 des médias de Coop-médias par e-mail, inscrivez-vous à la lettre d'information : " + url,
    );
    expect(draft.closing?.linkRange.uri).toBe(url);
  });

  it('writes the US thread in English and stays inside the post limit', () => {
    const thread = renderThread(
      [
        { screenName: 'propublica.org', text: 'a story', url: 'https://x/1' },
        { screenName: 'npr.org', text: 'another', url: 'https://x/2' },
        { screenName: 'democracynow.org', text: 'a third', url: 'https://x/3' },
      ] as never,
      '2026-12-26',
      {
        list: 'us',
        footerUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse',
        newsletterUrl: 'https://revue-de-presse.org/en-US/newsletter',
      },
    );

    expect(thread.lead.text).toContain('The 3 most-shared posts from US news outlets on Bluesky, December 26, 2026:');
    expect(thread.lead.text).toContain('Install the app on your Android phone:');
    expect(thread.closing?.text).toContain("To get the day's 10 most-shared posts by email every morning, subscribe to the US media newsletter:");
    expect(thread.lead.text).not.toContain('Installez');
    const graphemes = [...new Intl.Segmenter('en', { granularity: 'grapheme' })
      .segment(thread.lead.text)].length;
    expect(graphemes).toBeLessThanOrEqual(300);
  });

  it('leaves a French thread written exactly as it was', () => {
    const thread = renderThread(
      [
        { screenName: 'lemediatv', text: 'un sujet', url: 'https://x/1' },
        { screenName: 'disclose.ngo', text: 'un autre', url: 'https://x/2' },
        { screenName: 'politis.fr', text: 'un troisieme', url: 'https://x/3' },
      ] as never,
      '2026-12-26',
      { list: 'fr', newsletterUrl: 'https://n' },
    );

    expect(thread.lead.text).toContain('Top 3 des publications de presse parmi les plus relayées sur Bluesky le 26 décembre 2026 :');
    expect(thread.closing?.text).toContain("Pour recevoir chaque matin le top 10 des médias français par e-mail, inscrivez-vous à la lettre d'information : https://n");
  });
});

describe('a link the shortening cuts', () => {
  const ADDRESS = 'https://www.wired.com/story/leak-exposes-members-of-peter-thiels-secretive-dialog-society/';

  function replyTo(text: string) {
    const highlight = H(1, 'wired.com', text);
    return renderThread([highlight, highlight, highlight], '2026-12-31', { list: 'us' }).replies[0];
  }

  const covers = (text: string, link: LinkRange) =>
    Buffer.from(text, 'utf8').subarray(link.byteStart, link.byteEnd).toString('utf8');

  it('leads to the whole address, under the part that is shown', () => {
    const reply = replyTo(`${'é'.repeat(200)} ${ADDRESS}`);
    expect(reply.text.endsWith('…')).toBe(true);
    expect(reply.links.map((l) => l.uri)).toEqual([ADDRESS]);
    expect(covers(reply.text, reply.links[0])).toMatch(/^https:\/\/www\.wired\.com\/story\/.*…$/);
  });

  it('is left out when its host is not shown whole', () => {
    const host = `${'very-long-label.'.repeat(8)}example.org`;
    const reply = replyTo(`${'a'.repeat(200)} https://${host}/story`);
    expect(reply.text).toContain('https://very-long-label.');
    expect(reply.links).toEqual([]);
  });

  it('keeps the links that come before it, and those shown whole', () => {
    const reply = replyTo(`https://example.org/one ${'a'.repeat(190)} ${ADDRESS}`);
    expect(reply.links.map((l) => l.uri)).toEqual(['https://example.org/one', ADDRESS]);
    expect(covers(reply.text, reply.links[0])).toBe('https://example.org/one');
    const whole = replyTo(`Read ${ADDRESS}`);
    expect(covers(whole.text, whole.links[0])).toBe(ADDRESS);
  });

  it('is never made of an address that reached us already cut', () => {
    expect(replyTo('Read https://example.org/a-long-sto…').links).toEqual([]);
    expect(replyTo('Read https://example.org/a-long-sto...').links).toEqual([]);
  });

  it('still leads there when the text is shortened a second time', () => {
    const reply = replyTo(`${'a'.repeat(180)} ${ADDRESS}`);
    const shorter = truncateGraphemes(reply.text, 250);
    const [link] = linksShownIn(shorter, reply.fullText);
    expect(link.uri).toBe(ADDRESS);
    expect(covers(shorter, link)).toMatch(/^https:\/\/www\.wired\.com\/.*…$/);
  });
});
