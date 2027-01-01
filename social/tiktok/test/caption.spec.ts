import { describe, expect, it } from 'vitest';
import { highlights20260501 } from './fixtures/highlights-2026-05-01.ts';
import { buildCaption } from '../src/caption.ts';

describe('buildCaption', () => {
  const writtenOn = new Date('2026-12-18T12:00:00Z');
  const caption = buildCaption(highlights20260501, '2026-05-01', 'fr', undefined, writtenOn);

  it('opens on the day it covers, written out in French', () => {
    expect(caption).toMatch(/^Top 10 des publications .* le vendredi 1er mai 2026\./);
  });

  it('credits each source once, separated by interpunct', () => {
    expect(caption).toContain('lemonde.fr · mediapart.fr · franceculture.fr');
    expect(caption.match(/lemonde\.fr/g)?.length).toBe(1);
    expect(caption).toContain('#LeMonde');
  });

  it('tags and mentions the first three sources, and no more', () => {
    const lines = caption.split('\n');
    const hashtagLine = lines.find((l) => l.startsWith('#')) ?? '';
    const mentionLine = lines.find((l) => l.startsWith('@')) ?? '';

    expect(hashtagLine).toBe(
      '#LeMonde #Mediapart #FranceCulture #RevueDePresse #Bluesky #Actu #Presse #Journalisme',
    );
    expect(mentionLine).toBe('@lemondefr @mediapartfr @franceculture');
  });

  it('puts the mentions below the keywords', () => {
    const lines = caption.split('\n');

    expect(lines.findIndex((l) => l.startsWith('@'))).toBeGreaterThan(
      lines.findIndex((l) => l.startsWith('#')),
    );
  });

  it('spells every link it offers with its scheme', () => {
    expect(caption).toContain('🔗 https://revue-de-presse.org');
    expect(caption).toContain('📱 https://play.google.com/store/apps/details?id=org.revue_2_presse');

    for (const line of caption.split('\n').filter((l) => /^[🔗📰📱]/u.test(l))) {
      expect(line).toMatch(/^[🔗📰📱] https:\/\//u);
    }
  });

  it('lists derived source hashtags before static ones', () => {
    expect(caption).toMatch(/#LeMonde[\s\S]*#RevueDePresse/);
  });

  it('includes every static hashtag', () => {
    for (const tag of ['#RevueDePresse', '#Bluesky', '#Actu', '#Presse', '#Journalisme']) {
      expect(caption).toContain(tag);
    }
  });

  it.each(['fr', 'coop-medias', 'us'] as const)('leaves the media keyword out of the %s caption', (list) => {
    expect(buildCaption(highlights20260501, '2026-05-01', list)).not.toMatch(/#m[ée]dias?(?![\p{L}\p{N}_])/iu);
  });

  it('stays within TikTok caption hard cap (2200 chars)', () => {
    expect(caption.length).toBeLessThanOrEqual(2200);
  });

  it('emits no more than 30 hashtags', () => {
    const tags = caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
    expect(tags.length).toBeLessThanOrEqual(30);
  });

  it('all hashtags match the allowed regex', () => {
    const tags = caption.match(/#\S+/g) ?? [];
    for (const t of tags) expect(t).toMatch(/^#[\p{L}\p{N}_]+$/u);
  });

  it('throws if the highlights array is empty', () => {
    expect(() => buildCaption([], '2026-05-01')).toThrow();
  });
});

describe('buildCaption — the lead line each list gets', () => {
  it('names the press for the French media list', () => {
    const caption = buildCaption(highlights20260501, '2026-05-01', 'fr');

    expect(caption).toMatch(
      /^Top 10 des publications de presse parmi les plus relayées sur Bluesky le vendredi 1er mai 2026\b/,
    );
  });

  it('names Coop-médias for the Coop-médias list', () => {
    const caption = buildCaption(highlights20260501, '2026-05-01', 'coop-medias');

    expect(caption).toMatch(
      /^Top 10 des publications des médias de Coop-médias parmi les plus relayées sur Bluesky le vendredi 1er mai 2026\b/,
    );
  });

  it('treats the French media list as the default', () => {
    expect(buildCaption(highlights20260501, '2026-05-01')).toBe(
      buildCaption(highlights20260501, '2026-05-01', 'fr'),
    );
  });

  it('writes an ordinary day without the ordinal suffix', () => {
    const caption = buildCaption(highlights20260501, '2026-05-14', 'fr');

    expect(caption).toContain('le jeudi 14 mai 2026');
  });
});

describe('buildCaption — naming the outlets', () => {
  const accounts = {
    'lemonde.fr': { username: 'lemonde', verified: true, lastPostedOn: '2026-05-01' },
    'mediapart.fr': { username: 'mediapart', verified: false },
  };

  it('tags an outlet whose account was confirmed', () => {
    const caption = buildCaption(highlights20260501, '2026-05-01', 'fr', accounts, new Date('2026-05-02T12:00:00Z'));

    expect(caption).toContain('@lemonde');
  });

  it('writes an unconfirmed outlet by name rather than tagging it', () => {
    const caption = buildCaption(highlights20260501, '2026-05-01', 'fr', accounts);

    expect(caption).toContain('Mediapart');
    expect(caption).not.toContain('@mediapart');
  });
});

describe('buildCaption — where a reader can go next', () => {
  const fr = buildCaption(highlights20260501, '2026-12-17', 'fr');
  const coop = buildCaption(highlights20260501, '2026-12-17', 'coop-medias');

  it('points at the day\u2019s canonical address, the one the page declares', () => {
    expect(fr).toContain('revue-de-presse.org/2026-12-17/actualites-du-jeudi-17-decembre-2026');
  });

  it('points a Coop-médias video at that list for that day', () => {
    expect(coop).toContain(
      'revue-de-presse.org/2026-12-17/actualites-du-jeudi-17-decembre-2026/medias-societaires-coop-medias',
    );
  });

  it('writes the first of the month as the site does, without an ordinal', () => {
    expect(buildCaption(highlights20260501, '2026-08-01', 'fr')).toContain(
      '/2026-08-01/actualites-du-samedi-1-aout-2026',
    );
  });

  it('credits the Coop-médias members page on the Coop-médias video', () => {
    expect(coop).toContain('coop-medias.org/les-medias-independants/');
  });

  it('marks that link as a list of titles, not as a partnership', () => {
    expect(coop).toContain('📰 https://coop-medias.org/les-medias-independants/');
    expect(coop).not.toContain('🤝');
  });

  it('leaves the Coop-médias page off the press video, which is not about them', () => {
    expect(fr).not.toContain('coop-medias.org');
  });

  it('carries no # outside the hashtag line, so no URL is eaten as a tag', () => {
    for (const caption of [fr, coop]) {
      const lines = caption.split('\n');
      const tagLine = lines.findIndex((l) => l.startsWith('#'));

      expect(tagLine).toBeGreaterThan(0);
      expect(lines.slice(0, tagLine).join('\n')).not.toContain('#');
      expect(lines.slice(tagLine + 1).every((l) => !l.includes('#'))).toBe(true);
    }
  });

  it('stays well inside the caption limit with the links added', () => {
    expect(coop.length).toBeLessThanOrEqual(2200);
  });
});

describe('buildCaption — crediting an outlet with no TikTok account', () => {
  it('points at the outlet’s own site when it cannot be tagged', () => {
    const caption = buildCaption(highlights20260501, '2026-12-17', 'fr', {});

    expect(caption).toContain('mediapart.fr');
  });

  it('prefers the tag when the account is confirmed', () => {
    const caption = buildCaption(highlights20260501, '2026-12-17', 'fr', {
      'mediapart.fr': { username: 'mediapart', verified: true, lastPostedOn: '2026-12-17' },
    }, new Date('2026-12-18T12:00:00Z'));

    expect(caption).toContain('@mediapart');
  });

  it('falls back to the outlet’s name when Bluesky lends it the handle', () => {
    const lent = [{ ...highlights20260501[0]!, screenName: 'artefr.bsky.social' }];
    const caption = buildCaption(lent, '2026-12-17', 'fr', {});

    expect(caption).not.toContain('bsky.social');
    expect(caption).toContain('ARTE');
    expect(caption).not.toContain('artefr.bsky');
  });
});

describe('buildCaption — when the caption is written decides who is alive', () => {
  const accounts = {
    'lemonde.fr': {
      username: 'lemondefr',
      verified: true,
      evidence: 'https://www.lemonde.fr/',
      lastPostedOn: '2026-05-01',
    },
  };

  it('tags an outlet still posting when the caption is written', () => {
    const caption = buildCaption(highlights20260501, '2026-05-01', 'fr', accounts, new Date('2026-05-02T12:00:00Z'));

    expect(caption).toContain('@lemondefr');
  });

  it('drops the tag once that account has gone quiet', () => {
    const caption = buildCaption(highlights20260501, '2026-05-01', 'fr', accounts, new Date('2026-12-18T12:00:00Z'));

    expect(caption).not.toContain('@lemondefr');
    expect(caption).toContain('lemonde.fr');
  });
});

describe('buildCaption — the count must be the real one', () => {
  it('counts the posts the video actually covers', () => {
    const ten = buildCaption(highlights20260501, '2026-05-01');

    expect(ten).toMatch(/^Top 10 des publications /);
  });

  it('says three when it covers three', () => {
    const three = buildCaption(highlights20260501.slice(0, 3), '2026-05-01');

    expect(three).toMatch(/^Top 3 des publications /);
  });

  it('says one without pluralising the ranking', () => {
    const one = buildCaption(highlights20260501.slice(0, 1), '2026-05-01');

    expect(one).toMatch(/^Top 1 des publications /);
  });

  it('writes the US list in English, with its own address and hashtags', () => {
    const caption = buildCaption(
      [
        { screenName: 'propublica.org', title: 'a', url: 'https://x/1' },
        { screenName: 'npr.org', title: 'b', url: 'https://x/2' },
      ] as never,
      '2026-12-26',
      'us',
    );

    expect(caption).toContain('The 2 most-shared posts from US news outlets on Bluesky');
    expect(caption).toContain('Saturday, December 26, 2026');
    expect(caption).toContain('Featuring:');
    expect(caption).toContain('https://revue-de-presse.org/en-US/2026-12-26/news-of-saturday-december-26-2026');
    expect(caption).toContain('#PressReview');
    expect(caption).not.toContain('Au programme');
    expect(caption).not.toContain('#RevueDePresse ');
  });

  it('credits a US outlet by its masthead, and tags it the way it spells itself', () => {
    const caption = buildCaption(
      [
        { screenName: 'propublica.org', title: 'a', url: 'https://x/1' },
        { screenName: 'npr.org', title: 'b', url: 'https://x/2' },
        { screenName: 'nytimes.com', title: 'c', url: 'https://x/3' },
      ] as never,
      '2026-12-26',
      'us',
    );

    expect(caption).toContain('Featuring: ProPublica · NPR · The New York Times');
    expect(caption).toContain('#ProPublica');
    expect(caption).toContain('#NPR');
    expect(caption).not.toContain('#Npr');
    expect(caption).not.toContain('propublica.org ·');
  });

  it('falls back to the address for a US outlet it holds no name for', () => {
    const caption = buildCaption(
      [{ screenName: 'an-unknown-outlet.org', title: 'a', url: 'https://x/1' }] as never,
      '2026-12-26',
      'us',
    );

    expect(caption).toContain('Featuring: an-unknown-outlet.org');
  });

  it('keeps writing a French outlet by its address, name second', () => {
    const caption = buildCaption(
      [{ screenName: 'arretsurimages.net', title: 'a', url: 'https://x/1' }] as never,
      '2026-12-26',
      'fr',
    );

    expect(caption).toContain('Au programme : arretsurimages.net');
  });

  it('leaves the French lists written exactly as they were', () => {
    const caption = buildCaption(
      [{ screenName: 'lemediatv', title: 'a', url: 'https://x/1' }] as never,
      '2026-12-26',
      'fr',
    );

    expect(caption).toContain('Top 1 des publications de presse parmi les plus relayées sur Bluesky le samedi 26 décembre 2026.');
    expect(caption).toContain('Au programme :');
    expect(caption).toContain('#RevueDePresse');
    expect(caption).not.toContain('/en-US/');
  });

  it('keeps the co-operative’s members link to the list it belongs to', () => {
    const us = buildCaption(
      [{ screenName: 'npr.org', title: 'a', url: 'https://x/1' }] as never,
      '2026-12-26',
      'us',
    );

    expect(us).not.toContain('coop-medias.org/les-medias-independants/');
  });
});
