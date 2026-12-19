import { describe, expect, it } from 'vitest';

import {
  canonicalForYearReview,
  parseYearReviewPath,
  yearReviewHtmlPathFor,
  yearReviewMarkdownPathFor,
} from './addresses';

describe('year-review addresses', () => {
  it('spells the French media list by omission, as dated pages do', () => {
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'fr' })).toBe('/revue-de-l-annee-2026');
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'coop-medias' })).toBe(
      '/revue-de-l-annee-2026?liste=coop-medias',
    );
  });

  it('never carries a ranking, because the review has only one', () => {
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'fr' })).not.toContain('classement');
    expect(yearReviewMarkdownPathFor({ year: 2026, list: 'fr' })).not.toContain('classement');
  });

  it('appends .md before the query, as the dated variants do', () => {
    expect(yearReviewMarkdownPathFor({ year: 2026, list: 'coop-medias' })).toBe(
      '/revue-de-l-annee-2026.md?liste=coop-medias',
    );
  });

  it('reads its own paths back, and rejects what is not one', () => {
    expect(parseYearReviewPath('/revue-de-l-annee-2026')).toEqual({ year: 2026, markdown: false });
    expect(parseYearReviewPath('/revue-de-l-annee-2026.md')).toEqual({ year: 2026, markdown: true });
    expect(parseYearReviewPath('/revue-de-l-annee-20x6')).toBeUndefined();
    expect(parseYearReviewPath('/2026-12-01/actualites-du-mardi-1-decembre-2026')).toBeUndefined();
  });

  it('points a year review canonical at itself', () => {
    expect(canonicalForYearReview({ year: 2026, list: 'fr' })).toBe(
      'https://revue-de-presse.org/revue-de-l-annee-2026',
    );
  });

  it('is not mistaken for a dated path, and does not mistake one', () => {
    expect(parseDatedPath('/revue-de-l-annee-2026')).toBeUndefined();
    expect(parseDatedPath('/revue-de-l-annee-2026.md')).toBeUndefined();
  });
});
