// Which list a review page reads. The address answers it: the US review
// names no list because its edition has one, and reading the query there
// would hand the reader the French list under an English address.

import { describe, expect, it } from 'vitest';
import { listOfReviewAt } from './year-review-read';

describe('the list a review reads', () => {
  it('reads the US list on the US review, which names none', () => {
    expect(listOfReviewAt('/en-US/year-in-review-2026', undefined)).toBe('us');
  });

  it('reads the list the French address names', () => {
    expect(
      listOfReviewAt('/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias', undefined),
    ).toBe('medias-societaires-coop-medias');
  });

  it('falls back to the query where the address names no list', () => {
    expect(listOfReviewAt('/revue-de-l-annee-2026', 'medias-societaires-coop-medias')).toBe(
      'medias-societaires-coop-medias',
    );
  });

  it('ignores a query that contradicts the edition of the address', () => {
    // /en-US/…?liste=presse-francaise would otherwise draw the French map
    // under the US edition's own address.
    expect(listOfReviewAt('/en-US/year-in-review-2026', 'presse-francaise')).toBe('us');
  });
});
