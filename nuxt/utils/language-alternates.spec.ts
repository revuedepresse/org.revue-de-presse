import { describe, expect, it } from 'vitest';
import { languageAlternatesFor } from './language-alternates';

const hrefs = (path: string) => languageAlternatesFor(path, true).map(({ hreflang, href }) => [hreflang, href]);

describe('the languages a page is offered in', () => {
  it('names both, the page itself included, the same from either side', () => {
    const both = [
      ['fr-FR', 'https://revue-de-presse.org/fr-FR/mentions-legales'],
      ['en-US', 'https://revue-de-presse.org/en-US/legal-notice'],
    ];
    expect(hrefs('/fr-FR/mentions-legales')).toEqual(both);
    expect(hrefs('/en-US/legal-notice')).toEqual(both);
  });

  it('are none where the editions are about different media', () => {
    for (const path of [
      '/fr-FR',
      '/en-US',
      '/fr-FR/sources',
      '/fr-FR/lettre-quotidienne',
      '/fr-FR/archives/2026-05',
      '/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026',
      '/en-US/year-in-review-2026',
    ]) {
      expect(hrefs(path), path).toEqual([]);
    }
  });

  it('are none while one edition is unpublished', () => {
    expect(languageAlternatesFor('/mentions-legales', false)).toEqual([]);
  });
});
