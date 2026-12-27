import { describe, expect, it } from 'vitest';
import { editionPrefixRedirectFor } from './edition-prefix-redirect';

// Where the flag publishes the edition, the prefixed spelling is canonical
// and everything else is moved to it for good.
const movedTo = (path: string, query: Record<string, unknown> = {}): string | undefined =>
  editionPrefixRedirectFor(path, query, true)?.to;

describe('editionPrefixRedirectFor, with the edition published', () => {
  it('sends the bare root to the French edition', () => {
    expect(movedTo('/')).toBe('/fr-FR');
  });

  it('moves a page published before the prefix under it', () => {
    expect(movedTo('/nous-contacter', {})).toBe('/fr-FR/nous-contacter');
    expect(movedTo('/mentions-legales', {})).toBe('/fr-FR/mentions-legales');
    expect(movedTo('/conditions-utilisation', {})).toBe('/fr-FR/conditions-utilisation');
    expect(movedTo('/nous-soutenir', {})).toBe('/fr-FR/nous-soutenir');
    expect(movedTo('/accessibilite', {})).toBe('/fr-FR/accessibilite');
    expect(movedTo('/plan-du-site', {})).toBe('/fr-FR/plan-du-site');
  });

  it('moves the newsletters, which have no segment of their own', () => {
    expect(movedTo('/lettre-quotidienne', {})).toBe('/fr-FR/lettre-quotidienne');
    expect(movedTo('/lettre-quotidienne-coop-medias', {})).toBe(
      '/fr-FR/lettre-quotidienne-coop-medias',
    );
  });

  // Three launcher shortcuts installed on phones name the root with this
  // query, and the home page reads it to pick the list: dropping it would
  // land two of them on the French media instead of their own list.
  it('keeps a list the root was asked for', () => {
    expect(movedTo('/', { liste: 'coop-medias' })).toBe('/fr-FR?liste=coop-medias');
    expect(movedTo('/', { liste: 'fr-coop-medias' })).toBe('/fr-FR?liste=fr-coop-medias');
    expect(movedTo('/', { liste: 'coop-medias', utm_source: 'app' })).toBe(
      '/fr-FR?liste=coop-medias&utm_source=app',
    );
  });

  it('carries what a referrer added through the redirect', () => {
    expect(movedTo('/nous-contacter', { utm_source: 'lettre' })).toBe(
      '/fr-FR/nous-contacter?utm_source=lettre',
    );
  });

  it('resolves a trailing slash', () => {
    expect(movedTo('/nous-contacter/', {})).toBe('/fr-FR/nous-contacter');
  });

  it('leaves an address that already names its edition', () => {
    expect(movedTo('/fr-FR', {})).toBeUndefined();
    expect(movedTo('/fr-FR/nous-contacter', {})).toBeUndefined();
    expect(movedTo('/en-US', {})).toBeUndefined();
    expect(movedTo('/en-US/contact-us', {})).toBeUndefined();
  });

  // These are registered with other services under the address they have, or
  // belong to no edition, so moving them would break something outside.
  it('leaves an address that is not an edition page', () => {
    expect(movedTo('/bluesky-callback', {})).toBeUndefined();
    expect(movedTo('/bluesky-client-metadata.json', {})).toBeUndefined();
    expect(movedTo('/bluesky-jwks.json', {})).toBeUndefined();
    expect(movedTo('/.well-known/assetlinks.json', {})).toBeUndefined();
    expect(movedTo('/source/123/someone', {})).toBeUndefined();
    expect(movedTo('/studio/tiktok', {})).toBeUndefined();
    expect(movedTo('/contenu-introuvable', {})).toBeUndefined();
    expect(movedTo('/sitemap.xml', {})).toBeUndefined();
    expect(movedTo('/llms.txt', {})).toBeUndefined();
    expect(movedTo('/api/highlights', {})).toBeUndefined();
  });

  // The dated, live and sources addresses have gates of their own, which
  // already move them under the prefix; two gates would mean two hops.
  it('leaves the addresses another gate already moves', () => {
    expect(movedTo('/2026-12-26', {})).toBeUndefined();
    expect(movedTo('/2026-12-26/actualites-du-samedi-26-decembre-2026', {})).toBeUndefined();
    expect(movedTo('/en-direct', {})).toBeUndefined();
    expect(movedTo('/sources', {})).toBeUndefined();
    expect(movedTo('/sources/medias-societaires-coop-medias', {})).toBeUndefined();
  });

  it('never returns a target that would itself redirect', () => {
    for (const path of ['/', '/nous-contacter', '/nous-contacter/', '/lettre-quotidienne', '/plan-du-site']) {
      const target = movedTo(path);
      expect(target, `${path} should redirect`).toBeDefined();
      expect(movedTo(target as string), `${target} redirects again`).toBeUndefined();
    }
  });
});

describe('editionPrefixRedirectFor, with the edition still unpublished', () => {
  // This is what a merge must look like before the flag is set: the site
  // answers exactly the addresses it answered before, and the prefixed
  // spelling is not a surface of its own yet.
  it('sends a prefixed address back to the one the site serves', () => {
    expect(editionPrefixRedirectFor('/fr-FR', {}, false)).toEqual({ to: '/', status: 302 });
    expect(editionPrefixRedirectFor('/fr-FR/nous-contacter', {}, false)).toEqual({
      to: '/nous-contacter',
      status: 302,
    });
    expect(
      editionPrefixRedirectFor('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026', {}, false),
    ).toEqual({ to: '/2026-12-26/actualites-du-samedi-26-decembre-2026', status: 302 });
  });

  /**
   * A 301 is cached by the browser that follows it. Sending the prefixed
   * spelling back permanently would survive the flag being set and fight the
   * permanent redirect that then goes the other way, so this direction —
   * the provisional one — is temporary.
   */
  it('sends it back temporarily, so the switch is not fought by a cache', () => {
    expect(editionPrefixRedirectFor('/fr-FR/nous-contacter', {}, false)?.status).toBe(302);
    expect(editionPrefixRedirectFor('/nous-contacter', {}, true)?.status).toBe(301);
  });

  it('leaves every address the site already serves exactly where it is', () => {
    for (const path of [
      '/',
      '/nous-contacter',
      '/lettre-quotidienne',
      '/plan-du-site',
      '/en-direct',
      '/sources',
      '/2026-12-26/actualites-du-samedi-26-decembre-2026',
      '/bluesky-callback',
      '/politique-de-confidentialite',
    ]) {
      expect(editionPrefixRedirectFor(path, {}, false), `${path} must not move`).toBeUndefined();
    }
  });

  it('carries the query back with it', () => {
    expect(editionPrefixRedirectFor('/fr-FR', { liste: 'coop-medias' }, false)).toEqual({
      to: '/?liste=coop-medias',
      status: 302,
    });
  });

  it('leaves the US edition alone, which this flag publishes as a whole', () => {
    expect(editionPrefixRedirectFor('/en-US', {}, false)).toBeUndefined();
    expect(editionPrefixRedirectFor('/en-US/contact-us', {}, false)).toBeUndefined();
  });
});
