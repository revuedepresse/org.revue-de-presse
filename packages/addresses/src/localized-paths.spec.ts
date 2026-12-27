import { describe, expect, it } from 'vitest';
import { segmentsFor, localizeDateIn, rankingSegment } from './editions';

describe('path segments follow the edition they belong to', () => {
  it('spells the French segments as the site always has', () => {
    expect(segmentsFor('fr-FR')).toEqual({
      highlights: 'actualites-du-',
      live: 'en-direct',
      sources: 'sources',
      legal: 'mentions-legales',
      terms: 'conditions-utilisation',
      contact: 'nous-contacter',
      support: 'nous-soutenir',
      accessibility: 'accessibilite',
      sitemap: 'plan-du-site',
    });
  });

  it('spells the US segments in English', () => {
    expect(segmentsFor('en-US')).toEqual({
      highlights: 'news-of-',
      live: 'live',
      sources: 'sources',
      legal: 'legal-notice',
      terms: 'terms-of-use',
      contact: 'contact-us',
      support: 'support-us',
      accessibility: 'accessibility',
      sitemap: 'sitemap',
    });
  });

  it('writes a dated slug in the edition language', () => {
    expect(localizeDateIn('2026-12-26', 'fr-FR')).toBe('samedi-26-decembre-2026');
    expect(localizeDateIn('2026-12-26', 'en-US')).toBe('saturday-december-26-2026');
  });

  it('spells the ranking segment in the edition language', () => {
    expect(rankingSegment('first-sighting', 'fr-FR')).toBe('premiere-mesure');
    expect(rankingSegment('first-sighting', 'en-US')).toBe('first-measure');
    expect(rankingSegment('end-of-day', 'en-US')).toBe('end-of-day');
  });
});
