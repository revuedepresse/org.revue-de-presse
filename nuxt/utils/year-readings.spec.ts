import { describe, expect, it } from 'vitest';
import { READINGS, readingFromQuery } from './year-readings';

describe('readingFromQuery', () => {
  it('reads the reading the address names', () => {
    expect(readingFromQuery('carte')).toBe('carte');
    expect(readingFromQuery('sujets')).toBe('sujets');
  });

  it('opens on the chronology when the address names none', () => {
    expect(readingFromQuery(undefined)).toBe('chronologie');
  });

  it('opens on the chronology rather than trust a name it does not know', () => {
    expect(readingFromQuery('../etc')).toBe('chronologie');
  });

  it('reads the first of a repeated parameter, as a browser would', () => {
    expect(readingFromQuery(['sujets', 'carte'])).toBe('sujets');
  });

  it('names the three readings the review holds', () => {
    expect(READINGS).toEqual(['chronologie', 'carte', 'sujets']);
  });
});
