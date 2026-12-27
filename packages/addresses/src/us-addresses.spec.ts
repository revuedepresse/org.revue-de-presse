import { describe, expect, it } from 'vitest';
import { datedPath, livePath, parseDatedPath, parseLivePath } from './addresses';

describe('the US edition addresses read in English', () => {
  it('builds a dated address with English words', () => {
    expect(datedPath('2026-12-26', 'us-media')).toBe('/en-US/2026-12-26/news-of-saturday-december-26-2026');
  });

  it('builds the live address with an English segment', () => {
    expect(livePath('us-media')).toBe('/en-US/live');
  });

  it('reads back its own dated address', () => {
    expect(parseDatedPath('/en-US/2026-12-26/news-of-saturday-december-26-2026')).toEqual({
      day: '2026-12-26',
      localizedDate: 'saturday-december-26-2026',
      markdown: false,
      list: 'us-media',
      ranking: undefined,
    });
  });

  it('reads back its own live address', () => {
    expect(parseLivePath('/en-US/live')).toEqual({ list: 'us-media' });
  });

  // The French addresses are the ones already published until the flag is
  // set; edition-prefixes.spec.ts pins both sides of it.
  it('leaves the French addresses as the site serves them', () => {
    expect(datedPath('2026-12-26')).toBe('/2026-12-26/actualites-du-samedi-26-decembre-2026');
    expect(livePath()).toBe('/en-direct');
  });
});
