import { describe, expect, it } from 'vitest';
import {
  LATEST_YEAR_REVIEW,
  YEAR_REVIEWS,
  YEAR_REVIEW_YEARS,
  isYearReviewAvailable,
  yearReviewFromParam,
} from './year-reviews';

describe('the years the review carries', () => {
  it('carries 2025 and 2026 for all three lists', () => {
    expect(YEAR_REVIEW_YEARS).toEqual([2025, 2026]);
    expect(isYearReviewAvailable(2026, 'coop-medias')).toBe(true);
    expect(isYearReviewAvailable(2025, 'fr-coop-medias')).toBe(true);
  });

  it('refuses a year it does not carry', () => {
    expect(isYearReviewAvailable(2027, 'fr')).toBe(false);
    expect(yearReviewFromParam('2027')).toBeUndefined();
    expect(yearReviewFromParam('banana')).toBeUndefined();
    expect(yearReviewFromParam('2026')).toBe(2026);
  });

  it('names the most recent year it carries', () => {
    expect(LATEST_YEAR_REVIEW).toBe(2026);
  });

  it('starts no earlier than the day the lists began', () => {
    // The lists start 2025-03-04 (publisher-lists.ts); a 2024 review could
    // only ever be empty.
    expect(YEAR_REVIEWS.every((entry) => entry.year >= 2025)).toBe(true);
  });
});
