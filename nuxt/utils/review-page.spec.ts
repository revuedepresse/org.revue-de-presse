import { describe, expect, it } from 'vitest';
import { reviewPageKey } from './review-page';

describe('what a review keeps on screen while its reader moves', () => {
  it('is one page across the tabs, the lists, the periods and the keywords', () => {
    const key = reviewPageKey('/fr-FR/revue-de-l-annee-2026');
    expect(key).toBeDefined();
    for (const view of ['carte', 'medias-societaires-coop-medias/sujets', 'chronologie/mois/2026-01/mot-clef/Macron']) {
      expect(reviewPageKey(`/fr-FR/revue-de-l-annee-2026/${view}`)).toBe(key);
    }
  });

  it('is another page for another year or edition, and none elsewhere', () => {
    const keys = ['/fr-FR/revue-de-l-annee-2026', '/fr-FR/revue-de-l-annee-2025', '/en-US/year-in-review-2026'].map(
      reviewPageKey,
    );
    expect(new Set(keys).size).toBe(3);
    expect(reviewPageKey('/fr-FR/en-direct')).toBeUndefined();
  });
});
