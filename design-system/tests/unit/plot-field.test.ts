import { describe, expect, it } from 'vitest';
import { fieldOf, spreadAcross } from '../../src/utils/plot-field';

describe('fieldOf — the room the drawing is given', () => {
  it('is square in a square box', () => {
    expect(fieldOf(600, 600)).toEqual({ width: 100, height: 100 });
  });

  it('widens with the box, so a wide screen is drawn on and not left empty', () => {
    expect(fieldOf(1200, 600)).toEqual({ width: 200, height: 100 });
  });

  it('stops widening past the point where a drawing reads as a smear', () => {
    expect(fieldOf(4000, 600).width).toBe(240);
  });

  it('stops narrowing, so a tall box never squeezes the subjects into a column', () => {
    expect(fieldOf(300, 600).width).toBe(70);
  });

  it('keeps the square when the box has not been measured yet', () => {
    expect(fieldOf(0, 0)).toEqual({ width: 100, height: 100 });
  });
});

describe('spreadAcross — the projection laid into that room', () => {
  it('leaves a square field as it found it', () => {
    expect(spreadAcross(40, { width: 100, height: 100 })).toBe(40);
  });

  it('spreads the subjects over the width the box gives', () => {
    expect(spreadAcross(40, { width: 200, height: 100 })).toBe(80);
  });
});
