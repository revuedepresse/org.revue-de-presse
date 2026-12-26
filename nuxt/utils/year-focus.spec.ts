import { describe, expect, it } from 'vitest';
import { nextYear } from './year-focus';

describe('nextYear', () => {
  it('starts the loop on the first year, whatever both years were showing', () => {
    expect(nextYear(undefined, [2025, 2026])).toBe(2025);
  });

  it('walks from one year to the other, and back', () => {
    expect(nextYear(2025, [2025, 2026])).toBe(2026);
    expect(nextYear(2026, [2025, 2026])).toBe(2025);
  });

  it('comes back to the first year when the one on screen is not one of them', () => {
    expect(nextYear(1999, [2025, 2026])).toBe(2025);
  });
});
