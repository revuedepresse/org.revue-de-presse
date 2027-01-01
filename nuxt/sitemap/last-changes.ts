import type { PublisherListId } from '../utils/publisher-lists';
import { YEAR_REVIEWS } from '../utils/year-reviews';

// The day each list's sources page last changed: an outlet added, removed or
// renamed. last-changes.spec.ts fails when a roster moves and its date does not.
export const SOURCES_CHANGED: Record<PublisherListId, string> = {
  'presse-francaise': '2027-01-01',
  'medias-societaires-coop-medias': '2027-01-01',
  'presse-francaise-et-medias-societaires-coop-medias': '2027-01-01',
  us: '2026-12-28',
};

export const reviewLastmod = (year: number): string => {
  const review = YEAR_REVIEWS.find((entry) => entry.year === year);
  if (review === undefined) throw new Error(`no review of ${year}`);
  return new Date(review.changed).toISOString();
};
