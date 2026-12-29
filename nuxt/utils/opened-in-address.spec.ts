import { describe, expect, it } from 'vitest';
import { addressOfOpened, openedInAddress } from './opened-in-address';

describe('what the address says is open', () => {
  it('names a keyword by the word itself, not by its number', () => {
    // A number is this build's; a word is the reader's, and survives the
    // map being drawn again from other publications.
    expect(addressOfOpened({ key: 'sujet-12', label: 'dessin' })).toEqual({ sujet: 'dessin' });
  });

  it('names a press by its handle and a holder by its own name', () => {
    expect(addressOfOpened({ key: 'presse-lemonde.fr', label: 'Le Monde' })).toEqual({
      presse: 'lemonde.fr',
    });
    expect(addressOfOpened({ key: 'detenteur-xavier-niel', label: 'Xavier Niel' })).toEqual({
      detenteur: 'xavier-niel',
    });
  });

  it('says nothing when nothing is open, so the address stays clean', () => {
    expect(addressOfOpened(undefined)).toEqual({});
  });

  it('reads back what it wrote', () => {
    expect(openedInAddress({ sujet: 'dessin' })).toEqual({ kind: 'sujet', name: 'dessin' });
    expect(openedInAddress({ presse: 'lemonde.fr' })).toEqual({
      kind: 'presse',
      name: 'lemonde.fr',
    });
    expect(openedInAddress({ detenteur: 'xavier-niel' })).toEqual({
      kind: 'detenteur',
      name: 'xavier-niel',
    });
  });

  it('reads nothing out of an address that carries none of them', () => {
    expect(openedInAddress({ onglet: 'carte', liste: 'fr' })).toBeUndefined();
    expect(openedInAddress({ sujet: ['a', 'b'] })).toBeUndefined();
  });
});
