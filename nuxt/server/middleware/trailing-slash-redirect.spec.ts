import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { withoutTrailingSlash } from './trailing-slash-redirect';

describe('withoutTrailingSlash', () => {
  it('drops the slash and keeps the query', () => {
    expect(withoutTrailingSlash('/fr-FR/')).toBe('/fr-FR');
    expect(withoutTrailingSlash('/fr-FR/mentions-legales/?a=1&b=/')).toBe('/fr-FR/mentions-legales?a=1&b=/');
    expect(withoutTrailingSlash('/fr-FR/mentions-legales//')).toBe('/fr-FR/mentions-legales');
  });

  it('leaves an address without one, and the root', () => {
    for (const target of ['/', '/?a=1', '//', '/fr-FR', '/fr-FR?next=/a/']) {
      expect(withoutTrailingSlash(target), target).toBeUndefined();
    }
  });

  it('leaves what is not a page', () => {
    for (const target of ['/api/highlights/', '/_nuxt/x/', '/_ipx/x/', '/.well-known/x/', '/__sitemap__/']) {
      expect(withoutTrailingSlash(target), target).toBeUndefined();
    }
  });

  it('keeps an escape as it was written', () => {
    expect(withoutTrailingSlash('/fr-FR/a%0D%0Ab/')).toBe('/fr-FR/a%0D%0Ab');
  });

  it('never leads off the site', () => {
    for (const target of ['//evil.example/', '/\\evil.example/', '/%2Fevil.example/', '///evil.example//']) {
      const to = withoutTrailingSlash(target) ?? '/';
      expect(new URL(to, 'https://site.example').host, target).toBe('site.example');
    }
  });

  it('runs after every gate that moves an address', () => {
    const gates = readdirSync(__dirname).filter((name) => /-redirect\.ts$/.test(name)).sort();
    expect(gates.at(-1)).toBe('trailing-slash-redirect.ts');
  });
});
