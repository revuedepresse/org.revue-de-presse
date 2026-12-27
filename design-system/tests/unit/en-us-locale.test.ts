import { describe, expect, it } from 'vitest';
import enGB from '../../src/locales/en-GB.json';
import enUS from '../../src/locales/en-US.json';
import frFR from '../../src/locales/fr-FR.json';
import { t } from '../../src/utils/i18n';

describe('the US edition has a dictionary of its own', () => {
  it('covers every key the other editions cover', () => {
    expect(Object.keys(enUS).sort()).toEqual(Object.keys(frFR).sort());
    expect(Object.keys(enUS).sort()).toEqual(Object.keys(enGB).sort());
  });

  // Names, not phrases: these stay as they are in every edition. Coop-médias
  // is the list's own name. "Français" is the language naming itself, which is
  // what the edition switch offers a reader who cannot read the page they are
  // on — translating it there would defeat the control.
  const PROPER_NOUNS = ['Coop-médias', 'Français'];

  it('leaves no French phrase untranslated', () => {
    const french = Object.entries(enUS as Record<string, string>).filter(
      ([key, value]) =>
        value === (frFR as Record<string, string>)[key] &&
        /[éèàçùêâîô]/.test(value) &&
        !PROPER_NOUNS.includes(value),
    );
    expect(french).toEqual([]);
  });

  it('reads as American English, not British', () => {
    const BRITISH =
      /\b(organisation|organisations|personalise[ds]?|customise[ds]?|authorise[ds]?|recognise[ds]?|analyse[ds]?|favourites?|colours?|behaviour|honour|labour|neighbour|centres?|theatre|catalogue|dialogue|licence|defence|cancelled|travelled|grey)\b/i;
    const british = Object.entries(enUS as Record<string, string>).filter(([, v]) => BRITISH.test(v));
    expect(british).toEqual([]);
  });

  it('is reachable through t()', () => {
    expect(t('actions.quit.label', undefined, 'en-US')).toBe('Quit');
  });
});

describe('the live view speaks the edition\'s language', () => {
  const KEYS = [
    'live.nav.aria-label',
    'live.label',
    'live.unavailable',
    'live.title',
    'live.description',
  ];

  it('has every live key in all three editions', () => {
    for (const key of KEYS) {
      expect(Object.keys(frFR)).toContain(key);
      expect(Object.keys(enGB)).toContain(key);
      expect(Object.keys(enUS)).toContain(key);
    }
  });

  it('says it in English for the US edition', () => {
    expect(t('live.label', undefined, 'en-US')).toBe('Live');
    expect(t('live.unavailable', { count: 1, minimum: 3 }, 'en-US')).toContain('1');
    expect(t('live.unavailable', { count: 1, minimum: 3 }, 'en-US')).not.toMatch(/[éèàç]/);
  });

  it('leaves the French wording as it was', () => {
    expect(t('live.label', undefined, 'fr-FR')).toBe('En direct');
  });
});
