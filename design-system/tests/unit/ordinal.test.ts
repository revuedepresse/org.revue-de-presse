import { describe, expect, it } from 'vitest';
import { ordinal, setLocale, t } from '../../src/utils/i18n';

describe('a place in the ranking, spelled in the language of the reader', () => {
  it('spells French places with re and e', () => {
    setLocale('fr-FR');
    expect(ordinal(1)).toBe('1re');
    expect(ordinal(2)).toBe('2e');
    expect(ordinal(10)).toBe('10e');
  });

  it('spells US places with st, nd, rd and th', () => {
    setLocale('en-US');
    expect(ordinal(1)).toBe('1st');
    expect(ordinal(2)).toBe('2nd');
    expect(ordinal(3)).toBe('3rd');
    expect(ordinal(4)).toBe('4th');
    expect(ordinal(11)).toBe('11th');
    expect(ordinal(21)).toBe('21st');
  });

  it('reads the movement of a place in that language too', () => {
    setLocale('en-US');
    expect(t('rank.place', { ordinal: ordinal(1), move: t('rank.move.same') }))
      .toBe('1st place, unchanged');
    setLocale('fr-FR');
    expect(t('rank.place', { ordinal: ordinal(1), move: t('rank.move.same') }))
      .toBe('1re place, inchangée');
  });
});
