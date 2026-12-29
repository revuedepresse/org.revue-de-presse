import { describe, expect, it } from 'vitest';

import { PostTooLong, POST_LIMIT, fits, postLength, trimToFit } from './fit.ts';

const graphemes = (s: string): number => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].length;

describe('postLength', () => {
  it('counts characters and UTF-8 bytes separately', () => {
    expect(postLength('é')).toEqual({ chars: 1, bytes: 2 });
    expect(postLength('👍🏽')).toEqual({ chars: 1, bytes: 8 });
  });
});

describe('fits', () => {
  it('refuses text that fits in characters but not in bytes', () => {
    const text = 'é'.repeat(300);

    expect(postLength(text).chars).toBeLessThan(POST_LIMIT);
    expect(postLength(text).bytes).toBeGreaterThan(POST_LIMIT);
    expect(fits(text)).toBe(false);
  });
});

describe('trimToFit', () => {
  it('trims the elastic part from the tail until the whole fits', () => {
    const fixed = 'Top 3 des publications.';
    const elastic = 'mot '.repeat(200).trim();

    const { text, trimmed } = trimToFit(fixed, elastic, ' ');

    expect(fits(text)).toBe(true);
    expect(text.startsWith(`${fixed} `)).toBe(true);
    expect(trimmed).toBeGreaterThan(0);
    expect(trimmed).toBe(graphemes(elastic) - graphemes(text.slice(fixed.length + 1)));
  });

  it('never cuts a word in half', () => {
    const elastic = 'Le Monde publie une enquête fouillée sur les coulisses du gouvernement '.repeat(10).trim();
    const words = new Set(elastic.split(/\s+/));

    const { text } = trimToFit('Lead.', elastic, ' ');
    const kept = text.slice('Lead. '.length).split(/\s+/);

    expect(fits(text)).toBe(true);
    expect(kept.every((w) => words.has(w))).toBe(true);
  });

  it('leaves text that already fits exactly as it was', () => {
    const elastic = '  spaced  out  ';

    expect(trimToFit('Lead.', elastic, ' ')).toEqual({ text: `Lead. ${elastic}`, trimmed: 0 });
  });

  it('trims accented text to the byte limit, not only the character limit', () => {
    // Elastic is 399 characters and 599 bytes; the whole post is 405 characters and 605 bytes.
    const elastic = 'à '.repeat(200).trim();
    const whole = `Lead. ${elastic}`;
    expect(postLength(whole).chars).toBeLessThan(POST_LIMIT);
    expect(postLength(whole).bytes).toBeGreaterThan(POST_LIMIT);

    const { text, trimmed } = trimToFit('Lead.', elastic, ' ');

    expect(fits(text)).toBe(true);
    expect(trimmed).toBeGreaterThan(0);
  });

  it('returns the fixed part alone when the elastic part is empty', () => {
    expect(trimToFit('Lead.', '', ' ')).toEqual({ text: 'Lead.', trimmed: 0 });
  });

  it('throws PostTooLong when the fixed part alone will not fit', () => {
    expect(() => trimToFit('x'.repeat(POST_LIMIT), 'tail', ' ')).toThrow(PostTooLong);
  });

  it('falls back to the fixed part when the join alone pushes the result over', () => {
    const fixed = 'x'.repeat(470);
    const join = ' '.repeat(20);

    expect(trimToFit(fixed, 'tail words', join)).toEqual({ text: fixed, trimmed: graphemes('tail words') });
  });
});
