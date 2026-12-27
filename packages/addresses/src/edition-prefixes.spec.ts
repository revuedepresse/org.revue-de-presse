import { describe, expect, it } from 'vitest';
import { datedPath, livePath, sourcesPath, splitEdition } from './addresses';
import { defaultListForLocale, prefixForLocale } from './editions';

const FRENCH = defaultListForLocale('fr-FR');

describe('every edition names itself in its addresses', () => {
  it('gives the French edition a prefix of its own', () => {
    expect(prefixForLocale('fr-FR')).toBe('fr-FR');
    expect(prefixForLocale('en-US')).toBe('en-US');
  });

  it('builds French addresses under it', () => {
    expect(datedPath('2026-12-26', FRENCH)).toBe('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026');
    expect(livePath(FRENCH)).toBe('/fr-FR/en-direct');
    expect(sourcesPath(FRENCH)).toBe('/fr-FR/sources');
  });

  it('reads the prefix back off a French address', () => {
    expect(splitEdition('/fr-FR/en-direct')).toEqual({ locale: 'fr-FR', rest: '/en-direct' });
    expect(splitEdition('/fr-FR')).toEqual({ locale: 'fr-FR', rest: '/' });
  });

  it('still reads an address published before the prefix existed', () => {
    expect(splitEdition('/nous-contacter')).toEqual({ locale: 'fr-FR', rest: '/nous-contacter' });
    expect(splitEdition('/2026-12-26/actualites-du-samedi-26-decembre-2026')).toEqual({
      locale: 'fr-FR',
      rest: '/2026-12-26/actualites-du-samedi-26-decembre-2026',
    });
    expect(splitEdition('/')).toEqual({ locale: 'fr-FR', rest: '/' });
  });
});
