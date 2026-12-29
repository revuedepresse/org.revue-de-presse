import { describe, expect, it } from 'vitest';
import { blurDataUri, BLUR_FLOOR, meanChannelError, withinFloor } from './picture-blur';

describe('how far a placeholder strays from the picture it stands for', () => {
  it('says nothing strays when the two are the same', () => {
    const one = Uint8Array.from([10, 20, 30, 40]);

    expect(meanChannelError(one, Uint8Array.from([10, 20, 30, 40]))).toBe(0);
  });

  it('averages the distance over every channel of every pixel', () => {
    const ref = Uint8Array.from([0, 0, 0, 0]);
    const seen = Uint8Array.from([4, 8, 0, 0]);

    expect(meanChannelError(ref, seen)).toBe(3);
  });

  it('refuses to compare two readings of different lengths', () => {
    expect(() => meanChannelError(Uint8Array.from([1]), Uint8Array.from([1, 2]))).toThrow();
  });
});

describe('the quality a placeholder has to reach', () => {
  it('holds a placeholder that stays close enough to pass', () => {
    expect(withinFloor(BLUR_FLOOR - 1)).toBe(true);
  });

  it('turns one away at the floor and beyond, where the colours have drifted', () => {
    expect(withinFloor(BLUR_FLOOR)).toBe(false);
    expect(withinFloor(BLUR_FLOOR + 10)).toBe(false);
  });

  // Measured over mirrored pictures: a 16-pixel-wide WebP at quality 60
  // strays 5.93 per channel on average and 9.34 at worst, so a floor of 12
  // passes what that encoder produces and still turns away a placeholder
  // that has lost the picture's colours.
  it('sits above what the chosen encoding measures and below a wrong one', () => {
    expect(BLUR_FLOOR).toBeGreaterThan(10);
    expect(BLUR_FLOOR).toBeLessThan(20);
  });
});

describe('the address a card reads a placeholder from', () => {
  it('writes the bytes as a WebP data address', () => {
    expect(blurDataUri(Uint8Array.from([82, 73, 70, 70]))).toBe('data:image/webp;base64,UklGRg==');
  });
});
