import { afterEach, describe, expect, it } from 'vitest';
import { datedPath, livePath, sourcesPath, splitEdition } from './addresses';
import { defaultListForLocale, editionHome, prefixForLocale } from './editions';

const FRENCH = defaultListForLocale('fr-FR');
const FLAG = 'NUXT_PUBLIC_US_EDITION_ENABLED';

const withEdition = (enabled: boolean): void => {
  if (enabled) process.env[FLAG] = 'true';
  else delete process.env[FLAG];
};

afterEach(() => {
  delete process.env[FLAG];
});

describe('the French prefix waits for the flag that publishes the edition', () => {
  it('builds the addresses the site already serves while the flag is unset', () => {
    expect(prefixForLocale('fr-FR')).toBe('');
    expect(editionHome('fr-FR')).toBe('/');
    expect(datedPath('2026-12-26', FRENCH)).toBe('/2026-12-26/actualites-du-samedi-26-decembre-2026');
    expect(livePath(FRENCH)).toBe('/en-direct');
    expect(sourcesPath(FRENCH)).toBe('/sources');
  });

  it('builds them under the prefix once it is set', () => {
    withEdition(true);

    expect(prefixForLocale('fr-FR')).toBe('fr-FR');
    expect(editionHome('fr-FR')).toBe('/fr-FR');
    expect(datedPath('2026-12-26', FRENCH)).toBe('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026');
    expect(livePath(FRENCH)).toBe('/fr-FR/en-direct');
    expect(sourcesPath(FRENCH)).toBe('/fr-FR/sources');
  });

  it('answers only to the exact string, so a typo leaves the edition unpublished', () => {
    for (const value of ['', 'True', 'TRUE', '1', 'yes', 'false', ' true']) {
      process.env[FLAG] = value;
      expect(prefixForLocale('fr-FR'), `${JSON.stringify(value)} must not publish it`).toBe('');
    }
  });

  it('never gates the US edition, which has no unprefixed address to fall back on', () => {
    expect(prefixForLocale('en-US')).toBe('en-US');

    withEdition(true);
    expect(prefixForLocale('en-US')).toBe('en-US');
  });
});

describe('reading an address is never gated, whichever way the flag is set', () => {
  for (const enabled of [false, true]) {
    it(`reads a prefixed French address with the flag ${enabled ? 'set' : 'unset'}`, () => {
      withEdition(enabled);

      expect(splitEdition('/fr-FR/en-direct')).toEqual({ locale: 'fr-FR', rest: '/en-direct' });
      expect(splitEdition('/fr-FR')).toEqual({ locale: 'fr-FR', rest: '/' });
    });

    it(`reads an address published before the prefix existed, flag ${enabled ? 'set' : 'unset'}`, () => {
      withEdition(enabled);

      expect(splitEdition('/nous-contacter')).toEqual({ locale: 'fr-FR', rest: '/nous-contacter' });
      expect(splitEdition('/2026-12-26/actualites-du-samedi-26-decembre-2026')).toEqual({
        locale: 'fr-FR',
        rest: '/2026-12-26/actualites-du-samedi-26-decembre-2026',
      });
      expect(splitEdition('/')).toEqual({ locale: 'fr-FR', rest: '/' });
    });
  }
});
