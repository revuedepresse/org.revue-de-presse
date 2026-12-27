import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  defaultListForLocale,
  listsForLocale,
  localeForList,
  localeFromPrefix,
  prefixForLocale,
} from './editions';

describe('editions', () => {
  it('gives the French edition a prefix like any other, once its flag is set', () => {
    expect(prefixForLocale(DEFAULT_LOCALE, true)).toBe('fr-FR');
    expect(prefixForLocale(DEFAULT_LOCALE, false)).toBe('');
    expect(DEFAULT_LOCALE).toBe('fr-FR');
  });

  it('reads an unprefixed address as the default edition', () => {
    expect(localeFromPrefix('')).toBe(DEFAULT_LOCALE);
  });

  it('addresses the US edition under en-US', () => {
    expect(prefixForLocale('en-US')).toBe('en-US');
    expect(localeFromPrefix('en-US')).toBe('en-US');
  });

  it('reads an empty first segment as the French edition', () => {
    expect(localeFromPrefix('')).toBe('fr-FR');
  });

  it('does not mistake a list slug for a locale prefix', () => {
    expect(localeFromPrefix('medias-societaires-coop-medias')).toBeUndefined();
    expect(localeFromPrefix('2026-12-25')).toBeUndefined();
  });

  it('gives each edition its own default list', () => {
    expect(defaultListForLocale('fr-FR')).toBe('presse-francaise');
    expect(defaultListForLocale('en-US')).toBe('us-media');
  });

  it('keeps the editions apart: a reader of one is never offered the other', () => {
    expect(listsForLocale('en-US').map((list) => list.id)).toEqual(['us-media']);
    expect(listsForLocale('fr-FR').map((list) => list.id)).not.toContain('us-media');
    expect(listsForLocale('fr-FR')).toHaveLength(3);
  });

  it('knows which edition a list belongs to', () => {
    expect(localeForList('us-media')).toBe('en-US');
    expect(localeForList('presse-francaise')).toBe('fr-FR');
  });
});
