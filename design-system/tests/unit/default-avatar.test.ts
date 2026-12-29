import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR, showDefaultFace } from '../../src/utils/default-avatar';

describe('the face shown where an outlet’s picture has gone', () => {
  it('is carried inline, so it needs no request and cannot itself be missing', () => {
    expect(DEFAULT_AVATAR.startsWith('data:image/svg+xml,')).toBe(true);
  });

  it('is small enough to repeat on every card without weighing one down', () => {
    expect(DEFAULT_AVATAR.length).toBeLessThan(400);
  });

  it('draws the figure on a disc, as the source it stands in for does', () => {
    const drawn = decodeURIComponent(DEFAULT_AVATAR.replace('data:image/svg+xml,', ''));

    expect(drawn).toContain('<svg');
    expect(drawn).toContain('circle');
    expect(drawn).toContain('viewBox="0 0 48 48"');
  });

  it('puts the figure in place of a picture that did not arrive', () => {
    const picture = { src: 'https://example.test/gone' } as HTMLImageElement;

    showDefaultFace({ target: picture } as unknown as Event);

    expect(picture.src).toBe(DEFAULT_AVATAR);
  });

  it('asks only once, so a figure that somehow failed cannot loop', () => {
    const written: string[] = [];
    const picture = {
      get src(): string {
        return DEFAULT_AVATAR;
      },
      set src(address: string) {
        written.push(address);
      },
    } as HTMLImageElement;

    showDefaultFace({ target: picture } as unknown as Event);

    expect(written).toEqual([]);
  });
});
