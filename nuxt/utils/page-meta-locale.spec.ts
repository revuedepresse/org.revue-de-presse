import { describe, expect, it } from 'vitest';
import { descriptionFor, titleFor } from './page-meta-text';
import { readableDate } from './markdown-digest';

const US = { day: '2026-12-26', list: 'us-media' as const, ranking: undefined };
const FR = { day: '2026-12-26', list: 'presse-francaise' as const, ranking: undefined };

describe('a page describes itself in its edition\'s language', () => {
  it('reads the date in English for the US edition', () => {
    expect(readableDate('2026-12-26', 'en-US')).toMatch(/December/);
    expect(readableDate('2026-12-26', 'en-US')).not.toMatch(/décembre/);
  });

  it('keeps the French date exactly as it was', () => {
    expect(readableDate('2026-12-26')).toMatch(/décembre/);
  });

  it('titles and describes a US day in English', () => {
    expect(titleFor(US)).not.toMatch(/[éèàç]/);
    expect(descriptionFor(US)).not.toMatch(/[éèàç]/);
  });

  it('leaves the French day untouched', () => {
    expect(titleFor(FR)).toMatch(/Revue de presse/);
    expect(descriptionFor(FR)).toMatch(/relayées/);
  });
});
