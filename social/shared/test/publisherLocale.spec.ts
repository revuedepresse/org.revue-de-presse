import { describe, expect, it } from 'vitest';
import {
  isDefaultLocale,
  localeForPublisherList,
  longDateIn,
} from '../src/publisherLocale.ts';

describe('the language a list publishes in', () => {
  it('reads the US list as English', () => {
    expect(localeForPublisherList('us-media')).toBe('en-US');
    expect(isDefaultLocale('us-media')).toBe(false);
  });

  it('reads the French lists as French, by canonical id or legacy one', () => {
    expect(localeForPublisherList('fr')).toBe('fr-FR');
    expect(localeForPublisherList('presse-francaise')).toBe('fr-FR');
    expect(localeForPublisherList('coop-medias')).toBe('fr-FR');
    expect(isDefaultLocale('fr')).toBe(true);
  });
});

describe('a day written in a list’s own language', () => {
  it('writes an English date with the weekday first', () => {
    expect(longDateIn('en-US', '2026-12-26', { weekday: true }))
      .toBe('Saturday, December 26, 2026');
  });

  it('writes a French date with the weekday first and the month after the day', () => {
    expect(longDateIn('fr-FR', '2026-12-26', { weekday: true }))
      .toBe('samedi 26 décembre 2026');
  });

  it('omits the weekday unless asked', () => {
    expect(longDateIn('en-US', '2026-12-26')).toBe('December 26, 2026');
    expect(longDateIn('fr-FR', '2026-12-26')).toBe('26 décembre 2026');
  });

  it('writes the first of a French month as 1er, and an English one as 1', () => {
    expect(longDateIn('fr-FR', '2027-01-01')).toBe('1er janvier 2027');
    expect(longDateIn('en-US', '2027-01-01')).toBe('January 1, 2027');
  });
});
