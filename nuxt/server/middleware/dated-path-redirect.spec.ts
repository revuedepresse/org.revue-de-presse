import { describe, expect, it } from 'vitest';
import { redirectTargetFor } from './dated-path-redirect';
import { localizeDate } from '../../utils/addresses';

const DAY = '2026-12-11';
const SUFFIX = localizeDate(DAY);
const DATED = `/fr-FR/${DAY}/actualites-du-${SUFFIX}`;
// The same reading as it was addressed before the edition prefix existed.
const LEGACY = `/${DAY}/actualites-du-${SUFFIX}`;

describe('the English edition retires the French spelling of a reading', () => {
  const EN = '/en-US/2025-03-04/news-of-tuesday-march-4-2025';

  it('sends the French segment to the English one', () => {
    expect(redirectTargetFor(`${EN}/premiere-mesure`, {})).toBe(`${EN}/first-measure`);
  });

  it('leaves the English segment where it is', () => {
    expect(redirectTargetFor(`${EN}/first-measure`, {})).toBeUndefined();
  });
});

describe('redirectTargetFor', () => {
  it('turns a legacy query form into its path, in one hop', () => {
    expect(
      redirectTargetFor(DATED, { liste: 'presse-francaise-et-medias-societaires-coop-medias', classement: 'premiere-mesure' }),
    ).toBe(`${DATED}/presse-francaise-et-medias-societaires-coop-medias/premiere-mesure`);
    expect(redirectTargetFor(DATED, { liste: 'medias-societaires-coop-medias' })).toBe(`${DATED}/medias-societaires-coop-medias`);
    expect(redirectTargetFor(DATED, { classement: 'premiere-mesure' })).toBe(
      `${DATED}/premiere-mesure`,
    );
  });

  it('drops a query that spells a default, rather than keeping two addresses', () => {
    expect(redirectTargetFor(DATED, { liste: 'presse-francaise' })).toBeUndefined();
    expect(redirectTargetFor(DATED, { classement: 'fin-de-journee' })).toBeUndefined();
  });

  it('resolves a query form that also has a trailing slash in one hop', () => {
    expect(redirectTargetFor(`${DATED}/`, { liste: 'medias-societaires-coop-medias' })).toBe(`${DATED}/medias-societaires-coop-medias`);
  });

  it('strips a trailing slash from an address that is otherwise canonical', () => {
    expect(redirectTargetFor(`${DATED}/medias-societaires-coop-medias/`, {})).toBe(`${DATED}/medias-societaires-coop-medias`);
  });

  it('sends a bare day to its dated address', () => {
    expect(redirectTargetFor(`/${DAY}`, {})).toBe(DATED);
    expect(redirectTargetFor(`/${DAY}/`, {})).toBe(DATED);
  });

  it('carries a legacy query through a bare day in one hop', () => {
    expect(redirectTargetFor(`/${DAY}`, { liste: 'medias-societaires-coop-medias' })).toBe(`${DATED}/medias-societaires-coop-medias`);
  });

  it('corrects a localized date that does not name the day', () => {
    expect(redirectTargetFor(`/${DAY}/actualites-du-n-importe-quoi`, {})).toBe(DATED);
    expect(redirectTargetFor(`/${DAY}/actualites-du-n-importe-quoi/medias-societaires-coop-medias`, {})).toBe(
      `${DATED}/medias-societaires-coop-medias`,
    );
  });

  it('corrects a Markdown address the same way, keeping the suffix last', () => {
    expect(redirectTargetFor(`${DATED}.md`, { liste: 'medias-societaires-coop-medias' })).toBe(
      `${DATED}/medias-societaires-coop-medias.md`,
    );
  });

  it('leaves a canonical address alone', () => {
    expect(redirectTargetFor(DATED, {})).toBeUndefined();
    expect(redirectTargetFor(`${DATED}/medias-societaires-coop-medias/premiere-mesure`, {})).toBeUndefined();
    expect(redirectTargetFor(`${DATED}.md`, {})).toBeUndefined();
  });

  it('leaves alone what is not a dated address at all', () => {
    expect(redirectTargetFor('/sources', { liste: 'medias-societaires-coop-medias' })).toBeUndefined();
    expect(redirectTargetFor('/', { liste: 'medias-societaires-coop-medias' })).toBeUndefined();
    expect(redirectTargetFor('/llms.txt', {})).toBeUndefined();
  });

  it('does not redirect an unknown segment — that is a 404', () => {
    expect(redirectTargetFor(`${DATED}/pas-une-liste`, {})).toBeUndefined();
    expect(redirectTargetFor(`${DATED}/medias-societaires-coop-medias/medias-societaires-coop-medias`, {})).toBeUndefined();
  });

  it('never returns a target that would itself redirect', () => {
    const sources = [
      [DATED, { liste: 'presse-francaise-et-medias-societaires-coop-medias', classement: 'premiere-mesure' }],
      [`${DATED}/`, { liste: 'medias-societaires-coop-medias' }],
      [`/${DAY}`, { liste: 'medias-societaires-coop-medias' }],
      [`/${DAY}/`, {}],
      [`/${DAY}/actualites-du-n-importe-quoi`, {}],
      [`${DATED}.md`, { liste: 'medias-societaires-coop-medias' }],
    ] as const;
    for (const [path, query] of sources) {
      const target = redirectTargetFor(path, query);
      expect(target, `${path} should redirect`).toBeDefined();

      const [nextPath = '', nextQuery = ''] = (target as string).split('?');
      const reparsed = Object.fromEntries(new URLSearchParams(nextQuery));
      expect(
        redirectTargetFor(nextPath, reparsed),
        `${target} redirects again`,
      ).toBeUndefined();
    }
  });

  it('carries parameters it did not retire through the redirect', () => {
    expect(redirectTargetFor(DATED, { liste: 'medias-societaires-coop-medias', utm_source: 'newsletter' })).toBe(
      `${DATED}/medias-societaires-coop-medias?utm_source=newsletter`,
    );
    expect(redirectTargetFor(`${DATED}/`, { gclid: 'abc' })).toBe(`${DATED}?gclid=abc`);
    expect(redirectTargetFor(`/${DAY}`, { utm_source: 'x', utm_medium: 'y' })).toBe(
      `${DATED}?utm_source=x&utm_medium=y`,
    );
  });

  it('recognises a percent-encoded segment and names its plain spelling', () => {
    expect(redirectTargetFor(`${DATED}/coop%2Dmedias`, {})).toBe(`${DATED}/medias-societaires-coop-medias`);
    expect(redirectTargetFor(`${DATED}/co%6Fp-medias`, {})).toBe(`${DATED}/medias-societaires-coop-medias`);
    expect(redirectTargetFor(`/${DAY}/actualites-du-${SUFFIX.replace(/-/g, '%2D')}`, {})).toBe(DATED);
  });

  it('declines a day the calendar does not have', () => {
    expect(redirectTargetFor('/9999-99-99', {})).toBeUndefined();
    expect(redirectTargetFor('/2026-02-31', {})).toBeUndefined();
    expect(redirectTargetFor('/2026-02-31/actualites-du-mardi-3-mars-2026', {})).toBeUndefined();
  });
});

describe('a bare day under its edition', () => {
  it('goes to the dated address of that edition, in one hop', () => {
    for (const slash of ['', '/']) {
      expect(redirectTargetFor(`/fr-FR/${DAY}${slash}`, {})).toBe(DATED);
      expect(redirectTargetFor(`/en-US/2026-12-26${slash}`, {})).toBe(
        '/en-US/2026-12-26/news-of-saturday-december-26-2026',
      );
    }
  });

  it('takes a list from the query only where the edition has it', () => {
    const query = { liste: 'medias-societaires-coop-medias' };
    expect(redirectTargetFor(`/fr-FR/${DAY}`, query)).toBe(`${DATED}/medias-societaires-coop-medias`);
    expect(redirectTargetFor('/en-US/2026-12-26', query)).toBe(
      '/en-US/2026-12-26/news-of-saturday-december-26-2026',
    );
  });

  it('declines a day the calendar does not have', () => {
    expect(redirectTargetFor('/fr-FR/2026-02-31', {})).toBeUndefined();
  });
});

describe('an edition keeps its own address', () => {
  it('does not rewrite a US reading into a French one', () => {
    expect(
      redirectTargetFor('/en-US/2026-12-26/news-of-saturday-december-26-2026', {}),
    ).toBeUndefined();
  });

  it('keeps the US edition when a variant is carried', () => {
    const target = redirectTargetFor('/en-US/2026-12-26/news-of-saturday-december-26-2026/first-measure', {});
    if (target !== undefined) expect(target).toMatch(/^\/en-US\//);
  });

  it('still canonicalises a French reading, now under its prefix', () => {
    expect(redirectTargetFor('/2026-12-26', {})).toBe('/fr-FR/2026-12-26/actualites-du-samedi-26-decembre-2026');
  });

  it('moves a reading published before the edition prefix under it', () => {
    expect(redirectTargetFor(LEGACY, {})).toBe(DATED);
    expect(redirectTargetFor(`${LEGACY}/medias-societaires-coop-medias`, {})).toBe(
      `${DATED}/medias-societaires-coop-medias`,
    );
    expect(redirectTargetFor(`${LEGACY}.md`, {})).toBe(`${DATED}.md`);
  });
});
