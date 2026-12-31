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

  it('carries a dated day across, on the other edition’s own list and in its own words', () => {
    expect(counterpartPath('/2026-12-26/actualites-du-samedi-26-decembre-2026', 'en-US')).toBe('/en-US/2026-12-26/news-of-saturday-december-26-2026');
    expect(counterpartPath('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026', 'en-US')).toBe('/en-US/2026-12-26/news-of-saturday-december-26-2026');
    expect(counterpartPath('/en-US/2026-12-26/news-of-saturday-december-26-2026', 'fr-FR')).toBe('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026');
  });

  it('carries the day’s ranking across as the other edition spells it, on its own list', () => {
    // A French list has no US counterpart: the day is read on the US list.
    expect(counterpartPath('/fr-FR/2025-10-02/actualites-du-jeudi-2-octobre-2025/presse-francaise-et-medias-societaires-coop-medias/premiere-mesure', 'en-US')).toBe('/en-US/2025-10-02/news-of-thursday-october-2-2025/first-measure');
    expect(counterpartPath('/en-US/2025-10-02/news-of-thursday-october-2-2025/first-measure', 'fr-FR')).toBe('/fr-FR/2025-10-02/actualites-du-jeudi-2-octobre-2025/premiere-mesure');
  });

  it('carries the Markdown variant across as Markdown', () => {
    expect(counterpartPath('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026.md', 'en-US')).toBe('/en-US/2026-12-26/news-of-saturday-december-26-2026.md');
    expect(counterpartPath('/en-US/2026-12-26/news-of-saturday-december-26-2026.md', 'fr-FR')).toBe('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026.md');
  });

  // The one guard: a day before the other edition's list started has no page
  // there. Answering the home page is the promise: never a day that does not
  // exist.
  it('answers the home page for an address it cannot map', () => {
    // Every list started on 2025-03-04; a day before that exists in neither edition.
    expect(counterpartPath('/fr-FR/2025-03-01/actualites-du-samedi-1-mars-2025', 'en-US')).toBe('/en-US');
    expect(counterpartPath('/en-US/2025-03-01/news-of-saturday-march-1-2025', 'fr-FR')).toBe('/fr-FR');
    // The Coop-médias letter exists in one edition only: no counterpart.
    expect(counterpartPath('/fr-FR/lettre-quotidienne-coop-medias', 'en-US')).toBe('/en-US');
  });

  it('carries the newsletter across, under each edition’s own word', () => {
    expect(counterpartPath('/fr-FR/lettre-quotidienne', 'en-US')).toBe('/en-US/daily-newsletter');
    expect(counterpartPath('/lettre-quotidienne', 'en-US')).toBe('/en-US/daily-newsletter');
    expect(counterpartPath('/en-US/daily-newsletter', 'fr-FR')).toBe('/fr-FR/lettre-quotidienne');
  });
});
