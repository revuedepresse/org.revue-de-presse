import { describe, expect, it } from 'vitest';
import { renderPost } from '../src/renderPost.ts';
import { escapeLittleText } from '../src/littleText.ts';
import type { Highlight } from '../src/types.ts';

const SAMPLE: Highlight[] = Array.from({ length: 10 }, (_, i) => ({
  screenName: `Outlet${i + 1}`,
  publicationId: `pub-${i + 1}`,
  url: `https://bsky.app/profile/outlet${i + 1}.bsky.social/post/abc${i + 1}`,
  text: `Headline ${i + 1}`,
  date: '2026-05-20',
}));

const OPTS = {
  footerUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse',
  hashtag: '#RevueDePresse',
};

describe('renderPost', () => {
  it('renders the canonical commentary for 2026-05-20 with text before each link', () => {
    const out = renderPost(SAMPLE, '2026-05-20', OPTS);
    const entry = (i: number) =>
      `${String(i).padStart(2, ' ')}. Outlet${i}\n` +
      `    Headline ${i}\n` +
      `    https://bsky.app/profile/outlet${i}.bsky.social/post/abc${i}`;
    expect(out).toBe(
      'Top 10 des publications de presse parmi les plus relayées sur Bluesky le 20 mai 2026 :\n' +
        '\n' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(entry).join('\n\n') +
        '\n' +
        '\n' +
        'Retrouvez la revue de presse complète : ' +
        'https://revue-de-presse.org/2026-05-20/actualites-du-mercredi-20-mai-2026\n' +
        '\n' +
        "Installez l'application depuis votre téléphone Android : " +
        'https://play.google.com/store/apps/details?id=org.revue_2_presse\n' +
        '\n' +
        '#RevueDePresse',
    );
  });

  it('omits the text line when text is empty', () => {
    const noText: Highlight[] = [
      { screenName: 'OutletA', publicationId: 'a', url: 'https://bsky.app/post/a', text: '', date: '2026-05-20' },
    ];
    const out = renderPost(noText, '2026-05-20', OPTS);
    expect(out).toContain(' 1. OutletA\n    https://bsky.app/post/a');
    expect(out).not.toContain('\n    \n');
  });

  it('collapses internal whitespace in the text line', () => {
    const messy: Highlight[] = [
      {
        screenName: 'OutletA',
        publicationId: 'a',
        url: 'https://bsky.app/post/a',
        text: '  line one\n\n  line two\t  with tabs  ',
        date: '2026-05-20',
      },
    ];
    const out = renderPost(messy, '2026-05-20', OPTS);
    expect(out).toContain(' 1. OutletA\n    line one line two with tabs\n    https://bsky.app/post/a');
  });

  it('renders fewer than 10 items without padding', () => {
    const three = SAMPLE.slice(0, 3);
    const out = renderPost(three, '2026-05-20', OPTS);
    expect(out).toContain(' 1. Outlet1');
    expect(out).toContain(' 3. Outlet3');
    expect(out).not.toContain(' 4.');
  });

  it('throws on empty highlights', () => {
    expect(() => renderPost([], '2026-05-20', OPTS)).toThrow(/no highlights/i);
  });

  it('mentions the footer URL exactly once when provided', () => {
    const out = renderPost(SAMPLE, '2026-05-20', OPTS);
    const matches = out.match(/play\.google\.com/g) ?? [];
    expect(matches).toHaveLength(1);
  });

  it('mentions the hashtag exactly once when provided', () => {
    const out = renderPost(SAMPLE, '2026-05-20', OPTS);
    const matches = out.match(/#RevueDePresse/g) ?? [];
    expect(matches).toHaveLength(1);
  });

  it('omits the app line when footerUrl is empty, and still names the review', () => {
    const out = renderPost(SAMPLE, '2026-05-20', { hashtag: '#RevueDePresse' });
    expect(out).not.toContain('Installez');
    // The review's address is derived from the day, not configured, so it is
    // there whether or not an app link is.
    expect(out).toContain('Retrouvez la revue de presse complète : ');
    expect(out).toContain('#RevueDePresse');
  });

  it('omits the hashtag line when hashtag is empty', () => {
    const out = renderPost(SAMPLE, '2026-05-20', { footerUrl: 'https://example.org' });
    expect(out).toContain('https://example.org');
    expect(out).not.toContain('#RevueDePresse');
  });

  it('renders the header, the entries and the review link when both opts are empty', () => {
    const out = renderPost(SAMPLE.slice(0, 1), '2026-05-20');
    expect(out).toBe(
      'Top 10 des publications de presse parmi les plus relayées sur Bluesky le 20 mai 2026 :\n' +
        '\n' +
        ' 1. Outlet1\n' +
        '    Headline 1\n' +
        '    https://bsky.app/profile/outlet1.bsky.social/post/abc1\n' +
        '\n' +
        'Retrouvez la revue de presse complète : ' +
        'https://revue-de-presse.org/2026-05-20/actualites-du-mercredi-20-mai-2026',
    );
  });

  // Production incident 2026-05-25 05:30 Paris (post for 2026-05-24): the
  // commentary contained the unescaped parenthetical "(J'ai du mal à trouver
  // ...)". LinkedIn's LITTLE_TEXT parser sees `(...)` as the URN slot of a
  // MentionElement (`@FallbackText?(Urn)`); when the Urn fails to parse, the
  // post is created but only entry #1 renders. Per LinkedIn's LITTLE_TEXT
  // spec, all reserved characters (|){}@[]()<>#*_~\) must be backslash-escaped
  // when not used in a supported element/template.
  // https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/little-text-format
  describe('LITTLE_TEXT escaping', () => {
    const single = (text: string): Highlight[] => [
      { screenName: 'liberation.fr', publicationId: 'p', url: 'https://bsky.app/post/x', text, date: '2026-05-24' },
    ];

    it('escapes parentheses in the highlight text', () => {
      const out = renderPost(single('Lamia Ziadé (J’ai du mal à trouver le nombre exact)'), '2026-05-24', { ...OPTS, escapeText: (s) => escapeLittleText(s) });
      expect(out).toContain('Lamia Ziadé \\(J’ai du mal à trouver le nombre exact\\)');
      expect(out).not.toContain(' (J’ai du mal');
    });

    it('escapes angle brackets, braces, pipes, square brackets in the highlight text', () => {
      const out = renderPost(single('a<b>{c}|d[e]f'), '2026-05-24', { ...OPTS, escapeText: (s) => escapeLittleText(s) });
      expect(out).toContain('a\\<b\\>\\{c\\}\\|d\\[e\\]f');
    });

    it('escapes @ and bare * _ ~ in the highlight text', () => {
      const out = renderPost(single('Par @mathiasthepot.bsky.social *bold* _italic_ ~strike~'), '2026-05-24', { ...OPTS, escapeText: (s) => escapeLittleText(s) });
      expect(out).toContain(
        'Par \\@mathiasthepot.bsky.social \\*bold\\* \\_italic\\_ \\~strike\\~',
      );
    });

    it('does not escape the auto-detected #hashtag in the footer line', () => {
      const out = renderPost(SAMPLE.slice(0, 1), '2026-05-20', {
        ...OPTS,
        escapeText: escapeLittleText,
      });
      // The footer hashtag must remain literal so LinkedIn renders it as a
      // clickable HashtagElement.
      expect(out).toMatch(/\n#RevueDePresse$/);
      expect(out).not.toContain('\\#RevueDePresse');
    });

    // Production incident observed 2026-09-19: the footer of the daily digest
    // linked to https://lnkd.in/eFRyxddm, which resolves to
    // https://play.google.com/store/apps/details?id=org.revue2presse — a
    // non-existent app id. URLs were exempted from escaping on the assumption
    // that LinkedIn auto-detects them verbatim; it does not. The LITTLE_TEXT
    // parser runs first, so `org.revue_2_presse` is read as an italic run
    // `_2_` and BOTH underscores are dropped from the rendered text that the
    // link auto-detection then shortens.
    it('escapes reserved characters in the footer URL', () => {
      const out = renderPost(SAMPLE.slice(0, 1), '2026-05-20', {
        ...OPTS,
        escapeText: escapeLittleText,
      });
      expect(out).toContain('id=org.revue\\_2\\_presse');
      expect(out).not.toMatch(/id=org\.revue_2_presse/);
    });

    it('escapes reserved characters in each entry URL', () => {
      const out = renderPost(
        [{ screenName: 'outlet', publicationId: 'p', url: 'https://example.org/a_b(c)~d', text: '', date: '2026-05-20' }],
        '2026-05-20',
        { ...OPTS, escapeText: escapeLittleText },
      );
      expect(out).toContain('https://example.org/a\\_b\\(c\\)\\~d');
    });

    it('leaves URLs literal on the dry-run path (no escapeText)', () => {
      const out = renderPost(SAMPLE.slice(0, 1), '2026-05-20', OPTS);
      expect(out).toContain('id=org.revue_2_presse');
      expect(out).not.toContain('\\_');
    });

  });

  describe('newsletter invitation', () => {
    const FR_NEWSLETTER = 'https://revue-de-presse.org/lettre-quotidienne';
    const COOP_NEWSLETTER = 'https://revue-de-presse.org/lettre-quotidienne-coop-medias';

    it('invites French media readers to their newsletter, right before the full review link', () => {
      const out = renderPost(SAMPLE, '2026-05-20', { ...OPTS, newsletterUrl: FR_NEWSLETTER });
      expect(out).toContain(
        "Pour recevoir ce top 10 chaque matin, inscrivez-vous à la lettre d'information des médias français : " +
          FR_NEWSLETTER +
          '\n\nRetrouvez la revue de presse complète : ',
      );
      expect(out.startsWith('Top 10 des publications de presse parmi les plus relayées sur Bluesky le 20 mai 2026 :')).toBe(true);
    });

    it('gives Coop-médias its own heading and its own newsletter', () => {
      const out = renderPost(SAMPLE, '2026-05-20', { ...OPTS, list: 'coop-medias', newsletterUrl: COOP_NEWSLETTER });
      expect(
        out.startsWith('Top 10 des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le 20 mai 2026 :'),
      ).toBe(true);
      expect(out).toContain(
        "Pour recevoir ce top 10 chaque matin, inscrivez-vous à la lettre d'information dédiée à Coop-médias (coop-medias.org) : " +
          COOP_NEWSLETTER,
      );
      expect(out).not.toContain('médias français');
    });

    it("escapes the invitation's parentheses for LinkedIn's little text format", () => {
      const out = renderPost(SAMPLE, '2026-05-20', {
        ...OPTS,
        list: 'coop-medias',
        newsletterUrl: COOP_NEWSLETTER,
        escapeText: escapeLittleText,
      });
      expect(out).toContain("la lettre d'information dédiée à Coop-médias \\(coop-medias.org\\) : ");
      expect(out).not.toContain('Coop-médias (coop-medias.org)');
    });

    it('omits the invitation when no newsletter URL is given', () => {
      expect(renderPost(SAMPLE, '2026-05-20', OPTS)).not.toContain('inscrivez-vous');
    });

    it('escapes the newsletter URL like every other URL', () => {
      const out = renderPost(SAMPLE, '2026-05-20', {
        ...OPTS,
        newsletterUrl: 'https://revue-de-presse.org/lettre_quotidienne',
        escapeText: escapeLittleText,
      });
      expect(out).toContain('https://revue-de-presse.org/lettre\\_quotidienne');
    });
  });

  describe('media names', () => {
    const one = (h: Partial<Highlight>): Highlight[] => [
      { screenName: 'alternatives-economiques.fr', publicationId: 'p', url: 'https://bsky.app/post/p', text: 't', date: '2026-10-24', ...h },
    ];

    it('names a media by its Bluesky display name, which LinkedIn does not turn into a short link', () => {
      const out = renderPost(one({ displayName: 'Alternatives Economiques' }), '2026-10-24');
      expect(out).toContain(' 1. Alternatives Economiques\n');
      expect(out).not.toContain('alternatives-economiques.fr\n');
    });

    it('falls back on the handle when the display name is missing or blank', () => {
      expect(renderPost(one({}), '2026-10-24')).toContain(' 1. alternatives-economiques.fr\n');
      expect(renderPost(one({ displayName: '  ' }), '2026-10-24')).toContain(' 1. alternatives-economiques.fr\n');
    });

    it('escapes reserved characters in a display name', () => {
      const out = renderPost(one({ displayName: 'Rue89 (Bordeaux)' }), '2026-10-24', { escapeText: escapeLittleText });
      expect(out).toContain(' 1. Rue89 \\(Bordeaux\\)\n');
    });
  });

  it('writes the US list in English, newsletter line and footer included', () => {
    const post = renderPost(
      [{ screenName: 'propublica.org', text: 'a story', url: 'https://x/1' }] as never,
      '2026-12-26',
      {
        list: 'us',
        newsletterUrl: 'https://revue-de-presse.org/en-US/newsletter',
        footerUrl: 'https://revue-de-presse.org/en-US/2026-12-26/news-of-saturday-december-26-2026',
      },
    );

    expect(post).toContain('The 10 most-shared posts from US news outlets on Bluesky, December 26, 2026:');
    expect(post).toContain('To get this list every morning, subscribe to the US media newsletter:');
    expect(post).toContain('Read the full press review:');
    expect(post).not.toContain('Pour recevoir');
    expect(post).not.toContain('Retrouvez');
  });

  // The footer promised the press review and linked the store listing, in
  // both languages: the sentence described one thing and the URL opened
  // another. The review link is the day's own page, which the post can work
  // out for itself; the store listing keeps its own sentence.
  describe('the closing links say what they open', () => {
    const aPost = (): Highlight[] =>
      [{ screenName: 'lemediatv', text: 'un sujet', url: 'https://x/1' }] as never;

    it('links the day its own page, and names the app separately', () => {
      const post = renderPost(aPost(), '2026-10-24', {
        list: 'fr',
        footerUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse&hl=fr',
      });
      expect(post).toContain(
        'Retrouvez la revue de presse complète : https://revue-de-presse.org/2026-10-24/',
      );
      expect(post).toContain(
        "Installez l'application depuis votre téléphone Android : " +
          'https://play.google.com/store/apps/details?id=org.revue_2_presse&hl=fr',
      );
      expect(post).not.toMatch(
        /revue de presse complète : https:\/\/play\.google\.com/,
      );
    });

    it('says both in English for the US list', () => {
      const post = renderPost(
        [{ screenName: 'propublica.org', text: 'a story', url: 'https://x/1' }] as never,
        '2026-12-27',
        {
          list: 'us',
          footerUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse&hl=en',
        },
      );
      expect(post).toContain('Read the full press review: https://revue-de-presse.org/en-US/');
      expect(post).toContain(
        'Install the app on your Android phone: ' +
          'https://play.google.com/store/apps/details?id=org.revue_2_presse&hl=en',
      );
    });

    it('still names the review when no app link is configured', () => {
      const post = renderPost(aPost(), '2026-10-24', { list: 'fr' });
      expect(post).toContain('Retrouvez la revue de presse complète : ');
      expect(post).not.toContain('Installez');
    });
  });

  it('leaves a French post written exactly as it was', () => {
    const post = renderPost(
      [{ screenName: 'lemediatv', text: 'un sujet', url: 'https://x/1' }] as never,
      '2026-12-26',
      { list: 'fr', newsletterUrl: 'https://n', footerUrl: 'https://f' },
    );

    expect(post).toContain('Top 10 des publications de presse parmi les plus relayées sur Bluesky le 26 décembre 2026 :');
    expect(post).toContain("Pour recevoir ce top 10 chaque matin, inscrivez-vous à la lettre d'information des médias français : https://n");
    expect(post).toContain(
      'Retrouvez la revue de presse complète : ' +
        'https://revue-de-presse.org/2026-12-26/actualites-du-samedi-26-decembre-2026',
    );
    expect(post).toContain(
      "Installez l'application depuis votre téléphone Android : https://f",
    );
  });

  it('keeps an outlet’s name on the line it was given', () => {
    const named = (displayName: string) =>
      renderPost([{ ...SAMPLE[0]!, displayName }], '2026-05-20', OPTS).split('\n')[2];

    expect(named('Le Monde\n\n 2. Another\tOutlet')).toBe(' 1. Le Monde 2. Another Outlet');
    expect(named('x'.repeat(65))).toBe(' 1. Outlet1');
    expect(named('é'.repeat(64))).toBe(` 1. ${'é'.repeat(64)}`);
  });
});
