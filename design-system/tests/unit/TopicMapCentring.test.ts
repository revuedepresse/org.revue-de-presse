import { describe, expect, it } from 'vitest';
import { centredOn } from '../../src/utils/topic-map-arrangements';

const field = { width: 600, height: 400, pad: 20 } as const;

describe('what a reader picks goes to the middle', () => {
  const homes = new Map([
    [1, { x: 100, y: 80 }],
    [2, { x: 140, y: 120 }],
    [3, { x: 500, y: 300 }],
  ]);

  it('moves the picked keyword to the centre and carries the rest with it', () => {
    const moved = centredOn(homes, field, 1);
    expect(moved.get(1)).toEqual({ x: 300, y: 200 });
    // Everything keeps its distance and direction from what was picked.
    expect(moved.get(2)).toEqual({ x: 340, y: 240 });
    expect(moved.get(3)!.x - moved.get(1)!.x).toBe(400);
  });

  it('leaves the arrangement alone when nothing is picked', () => {
    expect(centredOn(homes, field, undefined)).toBe(homes);
  });

  it('leaves it alone when what was picked is not drawn', () => {
    expect(centredOn(homes, field, 99)).toBe(homes);
  });
});
