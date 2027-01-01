// The addresses of the review's views. Each is one a reader can be sent; the
// review and its periods are the ones a crawler is asked to keep.

import { describe, expect, it } from 'vitest';
import {
  canonicalForReviewAddress,
  heldBy,
  reviewAddressAt,
  statedAddress,
  urlForReviewAddress,
  type ReviewAddress,
} from './review-addresses';

const fr = (over: Partial<ReviewAddress> = {}): ReviewAddress => ({
  year: 2026,
  list: 'presse-francaise',
  ...over,
});

describe('what an advertised address declares as itself', () => {
  it('declares the review itself, as it always did', () => {
    expect(canonicalForReviewAddress(fr())).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026',
    );
  });

  it('declares the review, for a tab or for what one has open', () => {
    const opened = { kind: 'sujet', name: 'dessin' } as const;
    for (const view of [fr({ tab: 'carte' }), fr({ tab: 'carte', opened }), fr({ tab: 'sujets', opened })]) {
      expect(canonicalForReviewAddress(view)).toBe(canonicalForReviewAddress(fr()));
    }
  });

  it('is still shared as the view it is', () => {
    expect(urlForReviewAddress(fr({ tab: 'carte', opened: { kind: 'sujet', name: 'dessin' } }))).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026/carte/mot-clef/dessin',
    );
  });

  it('declares the period of the timeline, whichever tab it was carried to', () => {
    const period = { grain: 'mois', key: '2026-03' } as const;
    expect(canonicalForReviewAddress(fr({ tab: 'carte', period }))).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026/chronologie/mois/2026-03',
    );
  });

  it('declares a week as itself', () => {
    expect(canonicalForReviewAddress(fr({ period: { grain: 'semaine', key: '2026-03-02' } }))).toBe(
      'https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2026-03-02',
    );
  });
});

describe('the address a reader is actually on', () => {
  const FR = '/fr-FR/revue-de-l-annee-2026';

  it('reads the review itself when the address names nothing', () => {
    expect(reviewAddressAt(FR, {})).toEqual(fr());
  });

  it('reads the view its path names, whatever query is left behind it', () => {
    expect(reviewAddressAt(`${FR}/carte`, { onglet: 'sujets', sujet: 'dessin', liste: 'coop-medias' })).toEqual(
      fr({ tab: 'carte' }),
    );
  });

  it('reads the retired query of a bare review', () => {
    expect(reviewAddressAt(FR, { onglet: 'carte', par: 'mois', semaine: '2026-03', sujet: 'dessin' })).toEqual(
      fr({ tab: 'carte', period: { grain: 'mois', key: '2026-03' }, opened: { kind: 'sujet', name: 'dessin' } }),
    );
  });

  it('takes the grouping from the period, and from the query when there is none', () => {
    expect(reviewAddressAt(FR, { par: 'semaine', semaine: '2026-03' })?.period?.grain).toBe('mois');
    for (const par of ['mois', 'month']) expect(reviewAddressAt(FR, { par })).toEqual(fr({ grain: 'mois' }));
  });

  it('ignores a period or a tab the query spells wrongly', () => {
    expect(reviewAddressAt(FR, { par: 'semaine', semaine: '2026-02-30', onglet: 'inventé' })).toEqual(fr());
  });

  it('is nothing outside the review', () => {
    expect(reviewAddressAt('/fr-FR/2026-12-30', { onglet: 'carte' })).toBeUndefined();
  });

  it('states what is open only where the map holds it, and no grouping without a period', () => {
    const asked = fr({ tab: 'sujets', grain: 'mois', opened: { kind: 'sujet', name: 'Gagnez un téléphone' } });
    expect(statedAddress(asked, () => false)).toEqual(fr({ tab: 'sujets' }));
    expect(statedAddress(asked, () => true)).toEqual(fr({ tab: 'sujets', opened: asked.opened }));
  });
});

describe('a map drawn another way', () => {
  it('calls itself the map it is a drawing of', () => {
    const asked = fr({ tab: 'carte', arrangement: 'volume', holding: 'hidden' });

    expect(statedAddress(asked, () => true)).toEqual(fr({ tab: 'carte' }));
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
