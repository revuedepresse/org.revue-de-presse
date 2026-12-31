import { describe, expect, it } from 'vitest';
import { askedFromOurPages } from './same-origin';

const asked = (headers: Record<string, string>): boolean =>
  askedFromOurPages((name) => headers[name]);

describe('a request made from our own pages', () => {
  it('is one the browser says is', () => {
    expect(asked({ 'sec-fetch-site': 'same-origin' })).toBe(true);
    for (const site of ['cross-site', 'same-site', 'none']) {
      expect(asked({ 'sec-fetch-site': site }), site).toBe(false);
    }
  });

  it('is told by its origin where the browser says nothing', () => {
    const host = 'studio.local:3000';
    expect(asked({ origin: `http://${host}`, host })).toBe(true);
    expect(asked({ origin: 'https://site.local', host, 'x-forwarded-host': 'site.local' })).toBe(true);
    expect(asked({ origin: 'https://evil.example', host })).toBe(false);
    expect(asked({ origin: 'null', host })).toBe(false);
  });

  it('is not one that says neither', () => {
    expect(asked({ host: 'studio.local' })).toBe(false);
    expect(asked({})).toBe(false);
  });
});
