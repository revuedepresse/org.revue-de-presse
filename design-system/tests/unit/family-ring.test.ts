import { describe, expect, it } from 'vitest';
import { enclosing } from '../../src/utils/family-ring';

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
