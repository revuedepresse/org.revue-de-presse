import { describe, expect, it } from 'vitest';
import { liveHeadFor, liveTitleWithHeadline } from './live-head';

const contentOf = (list: Parameters<typeof liveHeadFor>[0], key: string): string | undefined =>
  liveHeadFor(list).meta.find((tag) => tag.name === key || tag.property === key)?.content;

const DESCRIPTIONS = ['description', 'og:description', 'twitter:description'];

describe('the head of the live page', () => {
  it('describes the US day in progress in English, on every card', () => {
    for (const key of DESCRIPTIONS) {
      expect(contentOf('us', key)).toMatch(/^Today's ranking/);
    }
  });

  it('describes the French day in progress rather than the site', () => {
    for (const key of DESCRIPTIONS) {
      expect(contentOf('presse-francaise', key)).toMatch(/^Le classement du jour/);
    }
  });

  it('names its own address', () => {
    expect(contentOf('us', 'og:url')).toBe('https://revue-de-presse.org/en-US/live');
    expect(liveHeadFor('us').link).toEqual([
      { rel: 'canonical', href: 'https://revue-de-presse.org/en-US/live' },
    ]);
  });

  it('stays out of the index', () => {
    expect(contentOf('us', 'robots')).toBe('noindex, follow');
  });
});

describe('the live title led by a headline', () => {
  it('says "Live" in the US edition', () => {
    expect(liveTitleWithHeadline('us', 'Storm drenches the state')).toBe(
      'Storm drenches the state — Live, US media',
    );
  });

  it('keeps the French wording', () => {
    expect(liveTitleWithHeadline('presse-francaise', 'Le budget rejeté')).toBe(
      'Le budget rejeté — En direct, Médias français',
    );
  });
});
