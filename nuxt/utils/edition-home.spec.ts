import { describe, expect, it } from 'vitest';
import { editionHomePath, isEditionHome } from './edition-home';

// The layout used to ask `route.path === '/'`, which is the French home and
// no other. On /en-US that answered no, so the US edition's home got none of
// what a home page carries: no live switch, no canonical, and the site-wide
// title in place of the day's own.
describe('every edition has a home, not just the French one', () => {
  it('recognises each edition home from its own address', () => {
    expect(isEditionHome('/')).toBe(true);
    expect(isEditionHome('/en-US')).toBe(true);
    expect(isEditionHome('/en-US/')).toBe(true);
  });

  it('does not take an inner page for a home', () => {
    expect(isEditionHome('/en-direct')).toBe(false);
    expect(isEditionHome('/en-US/live')).toBe(false);
    expect(isEditionHome('/en-US/sources')).toBe(false);
    expect(isEditionHome('/2026-12-26/actualites-du-samedi-26-decembre-2026')).toBe(false);
    expect(isEditionHome('/en-US/2026-12-26/news-of-saturday-december-26-2026')).toBe(false);
  });

  it('spells the address each edition reads its home under', () => {
    expect(editionHomePath('fr-FR')).toBe('/fr-FR');
    expect(editionHomePath('en-US')).toBe('/en-US');
  });
});
