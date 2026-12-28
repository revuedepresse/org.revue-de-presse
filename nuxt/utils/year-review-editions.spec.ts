// The review exists in two editions, each reading its own lists. What lets a
// reader cross between them is the edition switch, not a list in a chooser:
// the US list is not a filter of the French review, it is another review.

import { describe, expect, it } from 'vitest';
import { listsOfferedOnReview, otherEditionReview } from './year-review-editions';

describe('the lists a review offers', () => {
  it('offers the French review the French lists, and not the US one', () => {
    expect(listsOfferedOnReview('presse-francaise')).toEqual([
      'presse-francaise',
      'medias-societaires-coop-medias',
      'presse-francaise-et-medias-societaires-coop-medias',
    ]);
  });

  it('offers the US review nothing to choose: its edition has one list', () => {
    expect(listsOfferedOnReview('us')).toEqual([]);
  });
});

describe('the way across to the other edition’s review', () => {
  it('points the French review at the US one for the same year', () => {
    expect(otherEditionReview(2026, 'presse-francaise')).toEqual({
      href: '/en-US/year-in-review-2026',
      locale: 'en-US',
    });
  });

  it('points the US review back at the French one', () => {
    expect(otherEditionReview(2026, 'us')).toEqual({
      href: '/fr-FR/revue-de-l-annee-2026',
      locale: 'fr-FR',
    });
  });

  it('offers no crossing to a year the other edition does not carry', () => {
    // The US review is of 2026 alone; 2025 would be a link to a 404.
    expect(otherEditionReview(2025, 'presse-francaise')).toBeUndefined();
  });
});
