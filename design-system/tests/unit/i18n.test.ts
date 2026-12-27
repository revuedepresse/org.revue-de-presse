import { describe, expect, it } from 'vitest';
import frFR from '../../src/locales/fr-FR.json';
import enGB from '../../src/locales/en-GB.json';
import { t, type Locale } from '../../src/utils/i18n';

describe('i18n', () => {
  it('locale dictionaries have identical key sets', () => {
    const fr = Object.keys(frFR).sort();
    const en = Object.keys(enGB).sort();
    expect(fr).toEqual(en);
  });

  it('returns the key when no translation found (identity fallback)', () => {
    expect(t('does.not.exist')).toBe('does.not.exist');
  });

  it('looks up the default locale (fr-FR)', () => {
    expect(t('actions.quit.label')).toBe('Quitter');
  });

  it('respects locale override', () => {
    expect(t('actions.quit.label', undefined, 'en-GB')).toBe('Quit');
  });

  it('interpolates {var} placeholders', () => {
    expect(t('errors.password.too-short', { min: 15 })).toBe(
      'Le mot de passe doit contenir au moins 15 caractères.'
    );
    expect(t('errors.password.too-short', { min: 15 }, 'en-GB')).toBe(
      'Password must be at least 15 characters.'
    );
  });

  it('locale type matches dictionary keys', () => {
    const valid: Locale = 'fr-FR';
    const valid2: Locale = 'en-GB';
    expect(valid).toBe('fr-FR');
    expect(valid2).toBe('en-GB');
  });
});

describe('one of a thing is not several', () => {
  it('takes the singular key when the count is one', () => {
    // "1 publications contiennent" is not French. A key may carry a form for
    // one, and the plural stays where it is for every other count.
    expect(t('topic-map.publications.tally-said', { count: 1, word: 'philosophe' }, 'fr-FR')).toBe(
      '1 publication contient « philosophe ».',
    );
    expect(t('topic-map.publications.tally-said', { count: 7, word: 'Gaza' }, 'fr-FR')).toBe(
      '7 publications contiennent « Gaza ».',
    );
  });

  it('does the same in English', () => {
    expect(t('topic-map.publications.tally-said', { count: 1, word: 'Gaza' }, 'en-GB')).toBe(
      '1 publication contains “Gaza”.',
    );
  });
});

describe('every choice the map offers has its words', () => {
  it('names an arrangement, a measure and a list in both tongues', () => {
    const keys = [
      ...['reading', 'families', 'volume'].flatMap((how) => [
        `topic-map.arrangement.${how}`,
        `topic-map.arrangement.${how}.hint`,
        `topic-map.arrangement.${how}.short`,
      ]),
      ...['volume', 'carriers'].flatMap((what) => [
        `topic-map.measure.${what}`,
        `topic-map.measure.${what}.hint`,
        `topic-map.measure.${what}.short`,
      ]),
      ...['fr', 'coop-medias', 'fr-coop-medias'].flatMap((list) => [
        `topic-map.list.${list}.hint`,
        `topic-map.list.${list}.short`,
      ]),
    ];
    for (const key of keys) {
      for (const locale of ['fr-FR', 'en-GB'] as Locale[]) {
        expect(t(key, {}, locale), `${key} is missing from ${locale}`).not.toBe(key);
      }
    }
  });
});
