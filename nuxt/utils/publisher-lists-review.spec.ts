import { describe, expect, it } from 'vitest';

import { PUBLISHER_LISTS, reviewLabelOf } from './publisher-lists';

describe('what the review calls each list', () => {
  it('names the two presses as the review names them', () => {
    expect(reviewLabelOf('fr')).toBe('Presse établie');
    expect(reviewLabelOf('coop-medias')).toBe('Sociétaires de Coop-médias');
    expect(reviewLabelOf('fr-coop-medias')).toBe('Presse établie + Sociétaires de Coop-médias');
  });

  it('leaves the names the rest of the site uses alone', () => {
    // The newsletter, the page titles and the daily pages keep their own
    // wording: the review renames its filters, not the site.
    expect(PUBLISHER_LISTS.map((list) => list.label)).toEqual([
      'Médias français',
      'Coop-médias',
      'Médias français + Coop-médias',
    ]);
  });
});
