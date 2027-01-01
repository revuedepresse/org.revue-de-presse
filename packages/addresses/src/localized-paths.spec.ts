import { describe, expect, it } from 'vitest';
import { segmentsFor, localizeDateIn, rankingSegment, rankingFromSegment } from './editions';

describe('path segments follow the edition they belong to', () => {
  it('spells the French segments as the site always has', () => {
    expect(segmentsFor('fr-FR')).toEqual({
      highlights: 'actualites-du-',
      live: 'en-direct',
      newsletter: 'lettre-quotidienne',
      sources: 'sources',
      legal: 'mentions-legales',
      terms: 'conditions-utilisation',
      contact: 'nous-contacter',
      support: 'nous-soutenir',
      accessibility: 'accessibilite',
      sitemap: 'plan-du-site',
      review: 'revue-de-l-annee-',
      archive: 'archives',
    });
  });

  it('spells the US segments in English', () => {
    expect(segmentsFor('en-US')).toEqual({
      highlights: 'news-of-',
      live: 'live',
      newsletter: 'daily-newsletter',
      sources: 'sources',
      legal: 'legal-notice',
      terms: 'terms-of-use',
      contact: 'contact-us',
      support: 'support-us',
      accessibility: 'accessibility',
      sitemap: 'sitemap',
      review: 'year-in-review-',
      archive: 'archive',
    });
  });

  it('writes a dated slug in the edition language', () => {
    expect(localizeDateIn('2026-12-26', 'fr-FR')).toBe('samedi-26-decembre-2026');
    expect(localizeDateIn('2026-12-26', 'en-US')).toBe('saturday-december-26-2026');
  });

  it('writes the same slug wherever it is written', () => {
    const was = process.env.TZ;
    try {
      for (const zone of ['America/Los_Angeles', 'UTC', 'Europe/Paris', 'Pacific/Auckland']) {
        process.env.TZ = zone;
        expect(localizeDateIn('2026-12-26', 'en-US'), zone).toBe('saturday-december-26-2026');
      }
    } finally {
      if (was === undefined) delete process.env.TZ;
      else process.env.TZ = was;
    }
  });

  it('spells the ranking segment in the edition language', () => {
    expect(rankingSegment('premiere-mesure', 'fr-FR')).toBe('premiere-mesure');
    expect(rankingSegment('fin-de-journee', 'fr-FR')).toBe('fin-de-journee');
    expect(rankingSegment('premiere-mesure', 'en-US')).toBe('first-measure');
    expect(rankingSegment('fin-de-journee', 'en-US')).toBe('end-of-day');
  });

  it('reads a ranking segment back, in either edition language', () => {
    expect(rankingFromSegment('premiere-mesure', 'fr-FR')).toBe('premiere-mesure');
    expect(rankingFromSegment('first-measure', 'en-US')).toBe('premiere-mesure');
    expect(rankingFromSegment('end-of-day', 'en-US')).toBe('fin-de-journee');
    // The English edition shipped its first days spelled in French, so the
    // French segment stays readable there — that is what the redirect needs.
    expect(rankingFromSegment('premiere-mesure', 'en-US')).toBe('premiere-mesure');
    expect(rankingFromSegment('first-measure', 'fr-FR')).toBeUndefined();
    expect(rankingFromSegment('nothing-like-it', 'en-US')).toBeUndefined();
  });
});
