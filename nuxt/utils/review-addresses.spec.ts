// The addresses the review advertises. Each one is a view a reader can be
// sent, so each has to be reachable by typing it and has to say, in its own
// head, that it is itself — the bare year page was the canonical of all of
// them, which is a crawler's instruction to ignore every one.

import { describe, expect, it } from 'vitest';
import {
  canonicalForReviewAddress,
  heldBy,
  reviewAddressFrom,
  reviewAddressPath,
  type ReviewAddress,
} from './review-addresses';

const fr = (over: Partial<ReviewAddress> = {}): ReviewAddress => ({
  year: 2026,
  list: 'presse-francaise',
  ...over,
});

describe('the address of one view of the review', () => {
  it('names nothing when it is the review itself', () => {
    expect(reviewAddressPath(fr())).toBe('/fr-FR/revue-de-l-annee-2026');
  });

  it('names a tab that is not the one it opens on', () => {
    expect(reviewAddressPath(fr({ tab: 'carte' }))).toBe(
      '/fr-FR/revue-de-l-annee-2026?onglet=carte',
    );
  });

  it('leaves out the tab the review opens on', () => {
    expect(reviewAddressPath(fr({ tab: 'chronologie' }))).toBe('/fr-FR/revue-de-l-annee-2026');
  });

  it('names a week by the Monday it starts on', () => {
    expect(reviewAddressPath(fr({ period: { grain: 'semaine', key: '2026-03-02' } }))).toBe(
      '/fr-FR/revue-de-l-annee-2026?par=semaine&semaine=2026-03-02',
    );
  });

  it('names a month by the month', () => {
    expect(reviewAddressPath(fr({ period: { grain: 'mois', key: '2026-03' } }))).toBe(
      '/fr-FR/revue-de-l-annee-2026?par=mois&semaine=2026-03',
    );
  });

  it('names an open keyword on the tab that opens it', () => {
    expect(reviewAddressPath(fr({ tab: 'carte', opened: { kind: 'sujet', name: 'dessin' } }))).toBe(
      '/fr-FR/revue-de-l-annee-2026?onglet=carte&sujet=dessin',
    );
  });

  it('names an investor', () => {
    expect(
      reviewAddressPath(fr({ tab: 'carte', opened: { kind: 'detenteur', name: 'Bolloré' } })),
    ).toBe('/fr-FR/revue-de-l-annee-2026?onglet=carte&detenteur=Bollor%C3%A9');
  });

  it('names an outlet by its handle', () => {
    expect(
      reviewAddressPath(fr({ tab: 'carte', opened: { kind: 'presse', name: 'mediapart.fr' } })),
    ).toBe('/fr-FR/revue-de-l-annee-2026?onglet=carte&presse=mediapart.fr');
  });

  // The list is a path segment, not a query: writing it twice would give
  // every filtered address a second spelling of itself.
  it('carries the list in the path, as the review already does', () => {
    expect(reviewAddressPath(fr({ list: 'medias-societaires-coop-medias', tab: 'sujets' }))).toBe(
      '/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias?onglet=sujets',
    );
  });

  it('writes the US edition in its own words', () => {
    expect(reviewAddressPath({ year: 2025, list: 'us', tab: 'sujets' })).toBe(
      '/en-US/year-in-review-2025?onglet=sujets',
    );
  });
});

describe('what an advertised address declares as itself', () => {
  it('declares the review itself, as it always did', () => {
    expect(canonicalForReviewAddress(fr())).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026',
    );
  });

  // Every filtered address used to name the bare review as its canonical,
  // which tells a crawler to keep the bare one and drop this.
  it('declares the filtered address, not the review it belongs to', () => {
    expect(
      canonicalForReviewAddress(fr({ tab: 'carte', opened: { kind: 'sujet', name: 'dessin' } })),
    ).toBe('https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026?onglet=carte&sujet=dessin');
  });

  it('declares a week as itself', () => {
    expect(canonicalForReviewAddress(fr({ period: { grain: 'semaine', key: '2026-03-02' } }))).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026?par=semaine&semaine=2026-03-02',
    );
  });
});

describe('the address a reader is actually on', () => {
  const variant = { year: 2026, list: 'presse-francaise' } as const;
  const held = (): boolean => true;

  it('reads the review itself when the address names nothing', () => {
    expect(reviewAddressFrom(variant, {}, held)).toEqual(variant);
  });

  it('reads the tab, the period and what is open', () => {
    expect(
      reviewAddressFrom(variant, { onglet: 'carte', par: 'mois', semaine: '2026-03', sujet: 'dessin' }, held),
    ).toEqual({ ...variant, tab: 'carte', period: { grain: 'mois', key: '2026-03' }, opened: { kind: 'sujet', name: 'dessin' } });
  });

  it('ignores a period the address spells wrongly', () => {
    expect(reviewAddressFrom(variant, { par: 'semaine', semaine: '2026-02-30' }, held)).toEqual(variant);
  });

  it('ignores a tab the review does not have', () => {
    expect(reviewAddressFrom(variant, { onglet: 'inventé' }, held)).toEqual(variant);
  });

  it('round-trips the address it read', () => {
    const path = '/fr-FR/revue-de-l-annee-2026?onglet=carte&par=mois&semaine=2026-03&sujet=dessin';
    const query = Object.fromEntries(new URLSearchParams(path.split('?')[1] ?? ''));
    expect(reviewAddressPath(reviewAddressFrom(variant, query, held))).toBe(path);
  });

  it('opens nothing the map does not hold', () => {
    const asked = { onglet: 'sujets', sujet: 'Gagnez un téléphone' };
    expect(reviewAddressFrom(variant, asked, () => false)).toEqual({ ...variant, tab: 'sujets' });
  });
});

describe('what the map holds', () => {
  const holds = heldBy({
    lists: [
      {
        map: {
          regions: [{ label: 'pompiers' }],
          outlets: [{ handle: 'mediapart.fr' }],
        },
      },
    ],
  });

  it('is its subjects, its outlets and the holders recorded', () => {
    expect(holds({ kind: 'sujet', name: 'pompiers' })).toBe(true);
    expect(holds({ kind: 'presse', name: 'mediapart.fr' })).toBe(true);
    expect(holds({ kind: 'detenteur', name: 'alain-weill' })).toBe(true);
  });

  it('is not a word of one kind asked for as another, nor a word of nobody’s', () => {
    expect(holds({ kind: 'presse', name: 'pompiers' })).toBe(false);
    expect(holds({ kind: 'sujet', name: 'gagnez' })).toBe(false);
    expect(holds({ kind: 'detenteur', name: 'constructor' })).toBe(false);
  });

  it('is nothing while there is no map', () => {
    expect(heldBy(undefined)({ kind: 'sujet', name: 'pompiers' })).toBe(false);
  });
});
