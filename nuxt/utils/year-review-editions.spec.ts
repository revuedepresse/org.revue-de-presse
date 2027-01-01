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
    expect(otherEditionReview({ year: 2026, list: 'presse-francaise' })).toEqual({
      href: '/en-US/year-in-review-2026',
      locale: 'en-US',
    });
  });

  it('points the US review back at the French one', () => {
    expect(otherEditionReview({ year: 2026, list: 'us' })).toEqual({
      href: '/fr-FR/revue-de-l-annee-2026',
      locale: 'fr-FR',
    });
  });

  it('offers no crossing to a year the other edition does not carry', () => {
    // Both editions now review the same two years, so the case is a year
    // neither of them holds — a link to one would be a link to a 404.
    expect(otherEditionReview({ year: 2024, list: 'presse-francaise' })).toBeUndefined();
  });

  it('crosses to the other edition for either year they share', () => {
    expect(otherEditionReview({ year: 2025, list: 'presse-francaise' })?.href).toBe('/en-US/year-in-review-2025');
    expect(otherEditionReview({ year: 2025, list: 'us' })?.href).toBe('/fr-FR/revue-de-l-annee-2025');
  });
});

describe('the reading a reader is on, crossing between the editions', () => {
  it('keeps the arrangement of the map where the other edition has it', () => {
    const drawn = (arrangement: 'families' | 'holders') =>
      otherEditionReview({ year: 2026, list: 'presse-francaise', tab: 'carte', arrangement, holding: 'hidden' })?.href;
    expect(drawn('families')).toBe('/en-US/year-in-review-2026/map/by-family');
    expect(drawn('holders')).toBe('/en-US/year-in-review-2026/map');
  });

  it('carries the chosen reading onto the other edition', () => {
    expect(otherEditionReview({ year: 2026, list: 'presse-francaise', tab: 'carte' })?.href).toBe(
      '/en-US/year-in-review-2026/map',
    );
  });

  it('carries it back the other way', () => {
    expect(otherEditionReview({ year: 2026, list: 'us', tab: 'sujets' })?.href).toBe(
      '/fr-FR/revue-de-l-annee-2026/sujets',
    );
  });

  it('names no reading when the reader is on the one a review opens with', () => {
    expect(otherEditionReview({ year: 2026, list: 'presse-francaise', tab: 'chronologie' })?.href).toBe(
      '/en-US/year-in-review-2026',
    );
  });

  it('names no reading when none was asked for', () => {
    expect(otherEditionReview({ year: 2026, list: 'presse-francaise' })?.href).toBe('/en-US/year-in-review-2026');
  });

  it('carries the week and the keyword, each in the other edition’s words', () => {
    const week = { grain: 'semaine', key: '2026-11-02' } as const;
    expect(
      otherEditionReview({
        year: 2026,
        list: 'us',
        tab: 'chronologie',
        period: week,
        opened: { kind: 'sujet', name: 'court' },
      })?.href,
    ).toBe('/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2026-11-02/mot-clef/tribunal');
    expect(
      otherEditionReview({
        year: 2026,
        list: 'medias-societaires-coop-medias',
        tab: 'sujets',
        opened: { kind: 'sujet', name: 'décès' },
      })?.href,
    ).toBe('/en-US/year-in-review-2026/topics/keyword/died');
  });

  it('leaves behind what the other edition does not hold', () => {
    const from = { year: 2026, list: 'presse-francaise', tab: 'carte' } as const;
    for (const opened of [
      { kind: 'sujet', name: 'Macron' },
      { kind: 'presse', name: 'lemonde.fr' },
      { kind: 'detenteur', name: 'xavier-niel' },
    ] as const) {
      expect(otherEditionReview({ ...from, opened })?.href).toBe('/en-US/year-in-review-2026/map');
    }
  });
});
