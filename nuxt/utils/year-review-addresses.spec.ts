import { describe, expect, it } from 'vitest';

import {
  yearReviewPath,
  canonicalForYearReview,
  parseDatedPath,
  parseYearReviewPath,
  yearReviewHtmlPathFor,
  yearReviewMarkdownPathFor,
} from './addresses';

describe('year-review addresses', () => {
  it('spells the edition first and the default list by omission, as dated pages do', () => {
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'presse-francaise' })).toBe(
      '/fr-FR/revue-de-l-annee-2026',
    );
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'medias-societaires-coop-medias' })).toBe(
      '/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias',
    );
  });

  it('never carries a ranking, because the review has only one', () => {
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'presse-francaise' })).not.toContain(
      'classement',
    );
    expect(yearReviewMarkdownPathFor({ year: 2026, list: 'presse-francaise' })).not.toContain(
      'classement',
    );
  });

  it('ends the whole address with .md, after the list segment', () => {
    expect(yearReviewMarkdownPathFor({ year: 2026, list: 'medias-societaires-coop-medias' })).toBe(
      '/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias.md',
    );
  });

  it('reads its own paths back, list included, and rejects what is not one', () => {
    expect(parseYearReviewPath('/fr-FR/revue-de-l-annee-2026')).toEqual({
      year: 2026,
      list: 'presse-francaise',
      markdown: false,
    });
    expect(parseYearReviewPath('/fr-FR/revue-de-l-annee-2026.md')).toEqual({
      year: 2026,
      list: 'presse-francaise',
      markdown: true,
    });
    expect(
      parseYearReviewPath('/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias'),
    ).toEqual({ year: 2026, list: 'medias-societaires-coop-medias', markdown: false });
    expect(parseYearReviewPath('/fr-FR/revue-de-l-annee-20x6')).toBeUndefined();
    // A list from another edition is not reachable under this one's prefix.
    expect(parseYearReviewPath('/fr-FR/revue-de-l-annee-2026/us')).toBeUndefined();
    expect(parseYearReviewPath('/2026-12-01/actualites-du-mardi-1-decembre-2026')).toBeUndefined();
  });

  it('points a year review canonical at itself', () => {
    expect(canonicalForYearReview({ year: 2026, list: 'presse-francaise' })).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026',
    );
  });

  it('is not mistaken for a dated path, and does not mistake one', () => {
    expect(parseDatedPath('/fr-FR/revue-de-l-annee-2026')).toBeUndefined();
    expect(parseDatedPath('/fr-FR/revue-de-l-annee-2026.md')).toBeUndefined();
  });
});

describe('the review of the US list is read in its own edition', () => {
  it('is at the US edition’s address, in its own words', () => {
    expect(yearReviewPath(2026, 'us')).toBe('/en-US/year-in-review-2026');
  });

  it('names no list in the address: the edition has one', () => {
    expect(yearReviewHtmlPathFor({ year: 2026, list: 'us' })).toBe('/en-US/year-in-review-2026');
  });

  it('reads its own address back', () => {
    expect(parseYearReviewPath('/en-US/year-in-review-2026')).toEqual({
      year: 2026,
      list: 'us',
      markdown: false,
    });
  });

  it('is no address of the French edition, and the French review is none of its', () => {
    expect(parseYearReviewPath('/en-US/revue-de-l-annee-2026')).toBeUndefined();
    expect(parseYearReviewPath('/fr-FR/year-in-review-2026')).toBeUndefined();
  });

  it('offers the Markdown of it as every other page does', () => {
    expect(yearReviewMarkdownPathFor({ year: 2026, list: 'us' })).toBe(
      '/en-US/year-in-review-2026.md',
    );
  });
});
