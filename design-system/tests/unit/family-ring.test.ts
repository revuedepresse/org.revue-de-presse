import { describe, expect, it } from 'vitest';
import { enclosing, nameAt } from '../../src/utils/family-ring';

describe('enclosing', () => {
  it('covers every subject it is drawn around', () => {
    const members = [
      { x: 10, y: 10, r: 2 },
      { x: 20, y: 10, r: 4 },
      { x: 15, y: 20, r: 1 },
    ];
    const ring = enclosing(members);
    expect(ring).toBeDefined();
    for (const member of members) {
      const away = Math.hypot(member.x - (ring?.x ?? 0), member.y - (ring?.y ?? 0));
      expect(away + member.r).toBeLessThanOrEqual((ring?.r ?? 0) + 1e-9);
    }
  });

  it('rings a lone subject at its own place', () => {
    expect(enclosing([{ x: 7, y: 9, r: 3 }], 1)).toEqual({ x: 7, y: 9, r: 4 });
  });

  it('keeps the room it was asked for around the outermost subject', () => {
    const ring = enclosing(
      [
        { x: 0, y: 0, r: 1 },
        { x: 10, y: 0, r: 1 },
      ],
      2,
    );
    expect(ring).toEqual({ x: 5, y: 0, r: 8 });
  });

  it('has nothing to draw for a family with no subject on screen', () => {
    expect(enclosing([])).toBeUndefined();
  });
});

describe('nameAt', () => {
  it('writes the name just above the ring', () => {
    expect(nameAt({ x: 50, y: 50, r: 10 })).toEqual({ x: 50, y: 38.8 });
  });

  it('holds a long name inside a narrow field, where a short one fits', () => {
    // On a phone the field is 70 units across. A ten-letter name is about
    // 19 of them, so its middle cannot go past 60.5 without the tail of the
    // word hanging outside the drawing.
    expect(nameAt({ x: 66, y: 50, r: 6 }, 70, 22.5).x).toBe(58.75);
    expect(nameAt({ x: 66, y: 50, r: 6 }, 70, 6).x).toBe(62);
  });

  it('keeps the name inside the drawing when the ring reaches the top', () => {
    expect(nameAt({ x: 50, y: 6, r: 10 }).y).toBe(3);
  });

  it('keeps the name inside the drawing at either edge', () => {
    expect(nameAt({ x: 1, y: 50, r: 10 }).x).toBe(8);
    expect(nameAt({ x: 99, y: 50, r: 10 }).x).toBe(92);
  });
});
