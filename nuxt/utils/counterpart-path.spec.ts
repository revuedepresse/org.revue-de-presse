import { describe, expect, it } from 'vitest';

import { counterpartPath } from '@revue-de-presse/addresses';

describe('counterpartPath', () => {
  it('sends the home page to the other edition’s home page', () => {
    expect(counterpartPath('/', 'en-US')).toBe('/en-US');
    expect(counterpartPath('/en-US', 'fr-FR')).toBe('/');
  });

  it('carries the live view across, under each edition’s own word', () => {
    expect(counterpartPath('/en-direct', 'en-US')).toBe('/en-US/live');
    expect(counterpartPath('/en-US/live', 'fr-FR')).toBe('/en-direct');
  });

  it('carries the sources list across', () => {
    expect(counterpartPath('/sources', 'en-US')).toBe('/en-US/sources');
    expect(counterpartPath('/en-US/sources', 'fr-FR')).toBe('/sources');
  });

  it('leaves a path already in the target edition untouched', () => {
    expect(counterpartPath('/en-US/live', 'en-US')).toBe('/en-US/live');
    expect(counterpartPath('/sources', 'fr-FR')).toBe('/sources');
  });

  // A dated address spells its day in the edition's own language, so it has no
  // counterpart derivable from the address. Answering the home page is the
  // promise: never a day that does not exist.
  it('answers the home page for an address it cannot map', () => {
    expect(counterpartPath('/2026-12-26/actualites-du-samedi-26-decembre-2026', 'en-US')).toBe('/en-US');
    expect(counterpartPath('/en-US/2026-12-26/news-of-saturday-december-26-2026', 'fr-FR')).toBe('/');
    expect(counterpartPath('/nous-soutenir', 'en-US')).toBe('/en-US');
  });
});
