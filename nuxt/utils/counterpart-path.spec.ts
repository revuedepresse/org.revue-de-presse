import { describe, expect, it } from 'vitest';

import { counterpartPath } from '@revue-de-presse/addresses';

describe('counterpartPath', () => {
  it('sends the home page to the other edition’s home page', () => {
    expect(counterpartPath('/', 'en-US')).toBe('/en-US');
    expect(counterpartPath('/en-US', 'fr-FR')).toBe('/fr-FR');
  });

  it('carries the live view across, under each edition’s own word', () => {
    expect(counterpartPath('/en-direct', 'en-US')).toBe('/en-US/live');
    expect(counterpartPath('/en-US/live', 'fr-FR')).toBe('/fr-FR/en-direct');
  });

  it('carries the sources list across', () => {
    expect(counterpartPath('/sources', 'en-US')).toBe('/en-US/sources');
    expect(counterpartPath('/en-US/sources', 'fr-FR')).toBe('/fr-FR/sources');
  });

  it('leaves a path already in the target edition untouched', () => {
    expect(counterpartPath('/en-US/live', 'en-US')).toBe('/en-US/live');
    expect(counterpartPath('/sources', 'fr-FR')).toBe('/sources');
  });

  it('carries every page that has a name of its own across', () => {
    expect(counterpartPath('/nous-soutenir', 'en-US')).toBe('/en-US/support-us');
    expect(counterpartPath('/mentions-legales', 'en-US')).toBe('/en-US/legal-notice');
    expect(counterpartPath('/conditions-utilisation', 'en-US')).toBe('/en-US/terms-of-use');
    expect(counterpartPath('/nous-contacter', 'en-US')).toBe('/en-US/contact-us');
    expect(counterpartPath('/accessibilite', 'en-US')).toBe('/en-US/accessibility');
    expect(counterpartPath('/plan-du-site', 'en-US')).toBe('/en-US/sitemap');
  });

  it('carries them back the other way', () => {
    expect(counterpartPath('/en-US/support-us', 'fr-FR')).toBe('/fr-FR/nous-soutenir');
    expect(counterpartPath('/en-US/legal-notice', 'fr-FR')).toBe('/fr-FR/mentions-legales');
    expect(counterpartPath('/en-US/terms-of-use', 'fr-FR')).toBe('/fr-FR/conditions-utilisation');
    expect(counterpartPath('/en-US/contact-us', 'fr-FR')).toBe('/fr-FR/nous-contacter');
    expect(counterpartPath('/en-US/accessibility', 'fr-FR')).toBe('/fr-FR/accessibilite');
    expect(counterpartPath('/en-US/sitemap', 'fr-FR')).toBe('/fr-FR/plan-du-site');
  });

  // A dated address spells its day in the edition's own language, so it has no
  // counterpart derivable from the address. Answering the home page is the
  // promise: never a day that does not exist.
  it('answers the home page for an address it cannot map', () => {
    expect(counterpartPath('/2026-12-26/actualites-du-samedi-26-decembre-2026', 'en-US')).toBe('/en-US');
    expect(counterpartPath('/en-US/2026-12-26/news-of-saturday-december-26-2026', 'fr-FR')).toBe('/fr-FR');
    // The Coop-médias letter exists in one edition only: no counterpart.
    expect(counterpartPath('/fr-FR/lettre-quotidienne-coop-medias', 'en-US')).toBe('/en-US');
  });

  it('carries the newsletter across, under each edition’s own word', () => {
    expect(counterpartPath('/fr-FR/lettre-quotidienne', 'en-US')).toBe('/en-US/daily-newsletter');
    expect(counterpartPath('/lettre-quotidienne', 'en-US')).toBe('/en-US/daily-newsletter');
    expect(counterpartPath('/en-US/daily-newsletter', 'fr-FR')).toBe('/fr-FR/lettre-quotidienne');
  });
});
