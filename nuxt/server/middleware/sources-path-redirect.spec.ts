import { describe, expect, it } from 'vitest';
import { sourcesRedirectTargetFor } from './sources-path-redirect';

describe('sourcesRedirectTargetFor', () => {
  it('turns the retired query into the path segment that replaces it', () => {
    expect(sourcesRedirectTargetFor('/sources', { liste: 'medias-societaires-coop-medias' })).toBe(
      '/fr-FR/sources/medias-societaires-coop-medias',
    );
    expect(sourcesRedirectTargetFor('/sources', { liste: 'presse-francaise-et-medias-societaires-coop-medias' })).toBe(
      '/fr-FR/sources/presse-francaise-et-medias-societaires-coop-medias',
    );
  });

  it('accepts a list named by its id as well as by its slug', () => {
    expect(sourcesRedirectTargetFor('/sources', { liste: 'presse-francaise-et-medias-societaires-coop-medias' })).toBe(
      '/fr-FR/sources/presse-francaise-et-medias-societaires-coop-medias',
    );
  });

  it('drops a query that spells the default, rather than keeping two addresses', () => {
    expect(sourcesRedirectTargetFor('/fr-FR/sources', { liste: 'presse-francaise' })).toBeUndefined();
  });

  it('drops a ranking, which names no difference on this page', () => {
    expect(sourcesRedirectTargetFor('/fr-FR/sources', { classement: 'premiere-mesure' })).toBeUndefined();
    expect(
      sourcesRedirectTargetFor('/sources', { liste: 'medias-societaires-coop-medias', classement: 'premiere-mesure' }),
    ).toBe('/fr-FR/sources/medias-societaires-coop-medias');
  });

  it('strips a trailing slash from an address that is otherwise canonical', () => {
    expect(sourcesRedirectTargetFor('/fr-FR/sources/', {})).toBe('/fr-FR/sources');
    expect(sourcesRedirectTargetFor('/fr-FR/sources/medias-societaires-coop-medias/', {})).toBe(
      '/fr-FR/sources/medias-societaires-coop-medias',
    );
  });

  it('sends an escaped spelling to the plain one', () => {
    expect(sourcesRedirectTargetFor('/fr-FR/sources/coop%2Dmedias', {})).toBe(
      '/fr-FR/sources/medias-societaires-coop-medias',
    );
  });

  it('carries what a referrer added through the redirect', () => {
    expect(sourcesRedirectTargetFor('/sources', { liste: 'medias-societaires-coop-medias', utm_source: 'lettre' })).toBe(
      '/fr-FR/sources/medias-societaires-coop-medias?utm_source=lettre',
    );
  });

  it('leaves an address that is already the one the site emits', () => {
    expect(sourcesRedirectTargetFor('/fr-FR/sources', {})).toBeUndefined();
    expect(sourcesRedirectTargetFor('/fr-FR/sources/medias-societaires-coop-medias', {})).toBeUndefined();
    expect(
      sourcesRedirectTargetFor('/fr-FR/sources/medias-societaires-coop-medias', { utm_source: 'x' }),
    ).toBeUndefined();
  });

  it('lets the path win over a query that disagrees with it', () => {
    expect(
      sourcesRedirectTargetFor('/fr-FR/sources/medias-societaires-coop-medias', { liste: 'presse-francaise' }),
    ).toBeUndefined();
  });

  it('declines a segment naming no roster', () => {
    expect(sourcesRedirectTargetFor('/fr-FR/sources/inconnu', {})).toBeUndefined();
    expect(
      sourcesRedirectTargetFor('/fr-FR/sources/medias-societaires-coop-medias/premiere-mesure', {}),
    ).toBeUndefined();
  });

  it('moves an address published before the edition prefix under it', () => {
    expect(sourcesRedirectTargetFor('/sources', {})).toBe('/fr-FR/sources');
    expect(sourcesRedirectTargetFor('/sources/medias-societaires-coop-medias', {})).toBe(
      '/fr-FR/sources/medias-societaires-coop-medias',
    );
  });

  it('declines an address that is not the sources page', () => {
    expect(sourcesRedirectTargetFor('/source/123/someone', { liste: 'medias-societaires-coop-medias' })).toBeUndefined();
    expect(sourcesRedirectTargetFor('/2026-12-11', { liste: 'medias-societaires-coop-medias' })).toBeUndefined();
    expect(sourcesRedirectTargetFor('/', { liste: 'medias-societaires-coop-medias' })).toBeUndefined();
  });

  it('never returns a target that would itself redirect', () => {
    const sources: [string, Record<string, unknown>][] = [
      ['/sources', { liste: 'medias-societaires-coop-medias' }],
      ['/sources', { liste: 'medias-societaires-coop-medias', classement: 'premiere-mesure' }],
      ['/sources', { liste: 'medias-societaires-coop-medias', utm_source: 'lettre' }],
      ['/sources', {}],
      ['/fr-FR/sources/', {}],
      ['/fr-FR/sources/medias-societaires-coop-medias/', {}],
      ['/fr-FR/sources/coop%2Dmedias', {}],
    ];

    for (const [path, query] of sources) {
      const target = sourcesRedirectTargetFor(path, query);
      expect(target, `${path} should redirect`).toBeDefined();

      const [nextPath = '', nextQuery = ''] = (target as string).split('?');
      const reparsed = Object.fromEntries(new URLSearchParams(nextQuery));
      expect(
        sourcesRedirectTargetFor(nextPath, reparsed),
        `${target} redirects again`,
      ).toBeUndefined();
    }
  });
});
