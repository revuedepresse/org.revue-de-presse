import { describe, expect, it } from 'vitest';
import { SHADES, shadeOf } from '../../src/utils/topic-map-shades';

describe('reading a keyword’s weight as a shade', () => {
  const dots = [
    { id: 0, articles: 100, carriers: 3 },
    { id: 1, articles: 50, carriers: 20 },
    { id: 2, articles: 10, carriers: 11 },
  ];

  it('gives the loudest keyword the deepest green, by volume', () => {
    expect(shadeOf(dots[0]!, dots, 'volume')).toBe(SHADES - 1);
    expect(shadeOf(dots[2]!, dots, 'volume')).toBe(0);
  });

  it('answers a different order when read by the titles that carried it', () => {
    expect(shadeOf(dots[1]!, dots, 'carriers')).toBe(SHADES - 1);
    expect(shadeOf(dots[0]!, dots, 'carriers')).toBe(0);
  });

  it('spreads the steps over the range rather than over the ranking', () => {
    // 50 of 100 is the middle of the range, not the middle of three nodes.
    const middle = shadeOf(dots[1]!, dots, 'volume');
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(SHADES - 1);
  });

  it('reads a keyword with no count as the palest, not as the loudest', () => {
    const unknown = { id: 3, articles: 10 };
    expect(shadeOf(unknown, [...dots, unknown], 'carriers')).toBe(0);
  });

  it('paints one lone keyword in full rather than dividing by nothing', () => {
    const only = [{ id: 0, articles: 7, carriers: 2 }];
    expect(shadeOf(only[0]!, only, 'volume')).toBe(SHADES - 1);
  });
});
