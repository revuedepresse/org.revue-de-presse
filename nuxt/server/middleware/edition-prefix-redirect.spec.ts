import { describe, expect, it } from 'vitest';
import { editionPrefixRedirectFor } from './edition-prefix-redirect';

describe('editionPrefixRedirectFor', () => {
  it('sends the bare root to the French edition', () => {
    expect(editionPrefixRedirectFor('/', {})).toBe('/fr-FR');
  });

  it('moves a page published before the prefix under it', () => {
    expect(editionPrefixRedirectFor('/nous-contacter', {})).toBe('/fr-FR/nous-contacter');
    expect(editionPrefixRedirectFor('/mentions-legales', {})).toBe('/fr-FR/mentions-legales');
    expect(editionPrefixRedirectFor('/conditions-utilisation', {})).toBe('/fr-FR/conditions-utilisation');
    expect(editionPrefixRedirectFor('/nous-soutenir', {})).toBe('/fr-FR/nous-soutenir');
    expect(editionPrefixRedirectFor('/accessibilite', {})).toBe('/fr-FR/accessibilite');
    expect(editionPrefixRedirectFor('/plan-du-site', {})).toBe('/fr-FR/plan-du-site');
  });

  it('moves the newsletters, which have no segment of their own', () => {
    expect(editionPrefixRedirectFor('/lettre-quotidienne', {})).toBe('/fr-FR/lettre-quotidienne');
    expect(editionPrefixRedirectFor('/lettre-quotidienne-coop-medias', {})).toBe(
      '/fr-FR/lettre-quotidienne-coop-medias',
    );
  });

  // Three launcher shortcuts installed on phones name the root with this
  // query, and the home page reads it to pick the list: dropping it would
  // land two of them on the French media instead of their own list.
  it('keeps a list the root was asked for', () => {
    expect(editionPrefixRedirectFor('/', { liste: 'coop-medias' })).toBe('/fr-FR?liste=coop-medias');
    expect(editionPrefixRedirectFor('/', { liste: 'fr-coop-medias' })).toBe('/fr-FR?liste=fr-coop-medias');
    expect(editionPrefixRedirectFor('/', { liste: 'coop-medias', utm_source: 'app' })).toBe(
      '/fr-FR?liste=coop-medias&utm_source=app',
    );
  });

  it('carries what a referrer added through the redirect', () => {
    expect(editionPrefixRedirectFor('/nous-contacter', { utm_source: 'lettre' })).toBe(
      '/fr-FR/nous-contacter?utm_source=lettre',
    );
  });

  it('resolves a trailing slash', () => {
    expect(editionPrefixRedirectFor('/nous-contacter/', {})).toBe('/fr-FR/nous-contacter');
  });

  it('leaves an address that already names its edition', () => {
    expect(editionPrefixRedirectFor('/fr-FR', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/fr-FR/nous-contacter', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/en-US', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/en-US/contact-us', {})).toBeUndefined();
  });

  // These are registered with other services under the address they have, or
  // belong to no edition, so moving them would break something outside.
  it('leaves an address that is not an edition page', () => {
    expect(editionPrefixRedirectFor('/bluesky-callback', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/bluesky-client-metadata.json', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/bluesky-jwks.json', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/.well-known/assetlinks.json', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/source/123/someone', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/studio/tiktok', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/contenu-introuvable', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/sitemap.xml', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/llms.txt', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/api/highlights', {})).toBeUndefined();
  });

  // The dated, live and sources addresses have gates of their own, which
  // already move them under the prefix; two gates would mean two hops.
  it('leaves the addresses another gate already moves', () => {
    expect(editionPrefixRedirectFor('/2026-12-26', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/2026-12-26/actualites-du-samedi-26-decembre-2026', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/en-direct', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/sources', {})).toBeUndefined();
    expect(editionPrefixRedirectFor('/sources/medias-societaires-coop-medias', {})).toBeUndefined();
  });

  it('never returns a target that would itself redirect', () => {
    for (const path of ['/', '/nous-contacter', '/nous-contacter/', '/lettre-quotidienne', '/plan-du-site']) {
      const target = editionPrefixRedirectFor(path, {});
      expect(target, `${path} should redirect`).toBeDefined();
      expect(editionPrefixRedirectFor(target as string, {}), `${target} redirects again`).toBeUndefined();
    }
  });
});
