import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR, fallBackToDefault } from '../../src/utils/default-avatar';

describe('the face shown where an outlet has none', () => {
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

  // The swap is a plain attribute rather than a bound handler because the
  // page is rendered on the server: the browser meets a dead address, and
  // draws its broken-picture mark, before any of our code is running.
  it('swaps a picture that fails for the default, without waiting for us', () => {
    expect(fallBackToDefault).toContain('this.src=');
    expect(fallBackToDefault).toContain('data:image/svg+xml,');
  });

  it('asks only once, so a default that somehow failed cannot loop', () => {
    expect(fallBackToDefault).toContain('onerror=null');
  });
});
