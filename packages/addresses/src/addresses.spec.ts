import { describe, expect, it } from 'vitest';
import { PUBLISHER_LIST_IDS } from './publisher-lists';
import {
  MARKDOWN_SUFFIX,
  SITE_ORIGIN,
  canonicalForHome,
  canonicalForHtml,
  canonicalForMarkdown,
  datedPath,
  datedPathIsWellFormed,
  htmlPathFor,
  htmlUrlFor,
  localizeDate,
  markdownPathFor,
  markdownUrlFor,
  parseDatedPath,
  variantPath,
  legacyVariantFromQuery,
  normalizeOrigin,
  PRODUCTION_ORIGIN,
  SOURCES_PATH_PREFIX,
  parseSourcesPath,
  sourcesPath,
  sourcesUrlFor,
  livePath,
  liveUrlFor,
  parseLivePath,
} from './addresses';

const DAY = '2026-12-11';
const SUFFIX = localizeDate(DAY);

describe('the origin addresses are built from', () => {
  it('is production when nothing is configured', () => {
    expect(normalizeOrigin(undefined)).toBe(PRODUCTION_ORIGIN);
    expect(normalizeOrigin('')).toBe(PRODUCTION_ORIGIN);
    expect(normalizeOrigin('   ')).toBe(PRODUCTION_ORIGIN);
  });

  it('takes the origin it is given, so a preview links to itself', () => {
    expect(normalizeOrigin('https://deploy-preview-42--revue-de-presse.netlify.app')).toBe(
      'https://deploy-preview-42--revue-de-presse.netlify.app',
    );
    expect(normalizeOrigin('https://local.revue-de-presse.org')).toBe('https://local.revue-de-presse.org');
  });

  it('drops a trailing slash, which would otherwise double up in every address', () => {
    expect(normalizeOrigin('https://local.revue-de-presse.org/')).toBe('https://local.revue-de-presse.org');
    expect(normalizeOrigin('https://local.revue-de-presse.org///')).toBe('https://local.revue-de-presse.org');
  });

  it('builds a day address on whatever origin it was given', () => {
    expect(htmlUrlFor({ day: '2025-03-04', list: 'presse-francaise' }).startsWith(SITE_ORIGIN)).toBe(true);
  });
});

describe('the English edition spells its readings in English', () => {
  it('writes the US ranking segment in English', () => {
    expect(variantPath({ day: DAY, list: 'us', ranking: 'premiere-mesure' })).toBe('/first-measure');
    expect(htmlPathFor({ day: '2025-03-04', list: 'us', ranking: 'premiere-mesure' })).toBe(
      '/en-US/2025-03-04/news-of-tuesday-march-4-2025/first-measure',
    );
  });

  it('reads its own English address back', () => {
    const parsed = parseDatedPath('/en-US/2025-03-04/news-of-tuesday-march-4-2025/first-measure');
    expect(parsed?.list).toBe('us');
    expect(parsed?.ranking).toBe('premiere-mesure');
  });

  it('still reads the French spelling it published first', () => {
    const parsed = parseDatedPath('/en-US/2025-03-04/news-of-tuesday-march-4-2025/premiere-mesure');
    expect(parsed?.ranking).toBe('premiere-mesure');
  });

  it('leaves the French edition spelled in French', () => {
    expect(variantPath({ day: DAY, list: 'presse-francaise', ranking: 'premiere-mesure' })).toBe(
      '/premiere-mesure',
    );
    expect(
      parseDatedPath('/fr-FR/2025-03-04/actualites-du-mardi-4-mars-2025/first-measure'),
    ).toBeUndefined();
  });
});

describe('variantPath', () => {
  it('spells nothing for the French media on the default ranking', () => {
    expect(variantPath({ day: DAY, list: 'presse-francaise' })).toBe('');
    expect(variantPath({ day: DAY, list: 'presse-francaise', ranking: 'fin-de-journee' })).toBe('');
  });

  it('names a list that is not the French media', () => {
    expect(variantPath({ day: DAY, list: 'medias-societaires-coop-medias' })).toBe('/medias-societaires-coop-medias');
  });

  it('names a ranking only when it is not the default', () => {
    expect(variantPath({ day: DAY, list: 'presse-francaise', ranking: 'premiere-mesure' })).toBe(
      '/premiere-mesure',
    );
  });

  it('names both when both differ, the list first', () => {
    expect(variantPath({ day: DAY, list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'premiere-mesure' })).toBe(
      '/presse-francaise-et-medias-societaires-coop-medias/premiere-mesure',
    );
  });

  it('never spells a default, so one reading has one address', () => {
    expect(variantPath({ day: DAY, list: 'presse-francaise' })).not.toContain('fin-de-journee');
    expect(variantPath({ day: DAY, list: 'medias-societaires-coop-medias', ranking: 'fin-de-journee' })).toBe(
      '/medias-societaires-coop-medias',
    );
  });
});

describe('legacyVariantFromQuery', () => {
  it('reads the retired query spelling, by id', () => {
    expect(legacyVariantFromQuery({ liste: 'fr-coop-medias', classement: 'premiere-mesure' })).toEqual(
      { list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'premiere-mesure' },
    );
  });

  it('falls back to the defaults, as the query form always did', () => {
    expect(legacyVariantFromQuery({})).toEqual({ list: 'presse-francaise', ranking: undefined });
    expect(legacyVariantFromQuery({ liste: 'nope', classement: 'nope' })).toEqual({
      list: 'presse-francaise',
      ranking: undefined,
    });
  });

  it('also reads a list named by its slug, which the feeds now use', () => {
    expect(
      legacyVariantFromQuery({ liste: 'presse-francaise-et-medias-societaires-coop-medias' }),
    ).toEqual({
      list: 'presse-francaise-et-medias-societaires-coop-medias',
      ranking: undefined,
    });
  });

  it('reads a name a published link, a feed or a cron job still carries', () => {
    expect(legacyVariantFromQuery({ liste: 'fr-coop-medias' })).toEqual({
      list: 'presse-francaise-et-medias-societaires-coop-medias',
      ranking: undefined,
    });
    expect(legacyVariantFromQuery({ liste: 'coop-medias' })).toEqual({
      list: 'medias-societaires-coop-medias',
      ranking: undefined,
    });
  });
});

describe('paths', () => {
  it('writes the dated path the way the site always has', () => {
    expect(datedPath(DAY)).toBe(`/${DAY}/actualites-du-${SUFFIX}`);
  });

  it('appends .md after the variant segments, at the end of the whole path', () => {
    expect(markdownPathFor({ day: DAY, list: 'medias-societaires-coop-medias' })).toBe(
      `/${DAY}/actualites-du-${SUFFIX}/medias-societaires-coop-medias${MARKDOWN_SUFFIX}`,
    );
    expect(markdownPathFor({ day: DAY, list: 'presse-francaise' })).toBe(
      `/${DAY}/actualites-du-${SUFFIX}${MARKDOWN_SUFFIX}`,
    );
  });

  it('builds a page path from the dated path and the variant segments', () => {
    expect(htmlPathFor({ day: DAY, list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'premiere-mesure' })).toBe(
      `/${DAY}/actualites-du-${SUFFIX}/presse-francaise-et-medias-societaires-coop-medias/premiere-mesure`,
    );
  });

  it('builds absolute URLs on the site origin', () => {
    expect(htmlUrlFor({ day: DAY, list: 'presse-francaise' })).toBe(`${SITE_ORIGIN}${htmlPathFor({ day: DAY, list: 'presse-francaise' })}`);
    expect(markdownUrlFor({ day: DAY, list: 'presse-francaise' })).toBe(
      `${SITE_ORIGIN}${markdownPathFor({ day: DAY, list: 'presse-francaise' })}`,
    );
  });
});

describe('canonicalForMarkdown', () => {
  it('points at the HTML page of the same list and ranking, not a bare one', () => {
    const variant = { day: DAY, list: 'medias-societaires-coop-medias' as const, ranking: 'premiere-mesure' as const };
    expect(canonicalForMarkdown(variant)).toBe(
      `${SITE_ORIGIN}/${DAY}/actualites-du-${SUFFIX}/medias-societaires-coop-medias/premiere-mesure`,
    );
  });

  it('never points at the .md itself', () => {
    const variant = { day: DAY, list: 'presse-francaise' as const };
    expect(canonicalForMarkdown(variant)).not.toContain('.md');
  });
});

describe('parseDatedPath', () => {
  it('reads a day and tells HTML from Markdown', () => {
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}`)).toEqual({
      day: DAY,
      localizedDate: SUFFIX,
      markdown: false,
      list: 'presse-francaise',
      ranking: undefined,
    });
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}.md`)).toEqual({
      day: DAY,
      localizedDate: SUFFIX,
      markdown: true,
      list: 'presse-francaise',
      ranking: undefined,
    });
  });

  it('reads the list and the ranking back out of the segments', () => {
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/medias-societaires-coop-medias/premiere-mesure`)).toEqual({
      day: DAY,
      localizedDate: SUFFIX,
      markdown: false,
      list: 'medias-societaires-coop-medias',
      ranking: 'premiere-mesure',
    });
    expect(
      parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/presse-francaise-et-medias-societaires-coop-medias.md`),
    ).toMatchObject({ list: 'presse-francaise-et-medias-societaires-coop-medias', markdown: true });
  });

  it('refuses a segment that is not a known slug', () => {
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/pas-une-liste`)).toBeUndefined();
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/fr-coop-medias`)).toBeUndefined();
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/fin-de-journee`)).toBeUndefined();
  });

  it('refuses segments in the wrong order, or repeated', () => {
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/premiere-mesure/medias-societaires-coop-medias`)).toBeUndefined();
    expect(parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/medias-societaires-coop-medias/medias-societaires-coop-medias`)).toBeUndefined();
    expect(
      parseDatedPath(`/${DAY}/actualites-du-${SUFFIX}/medias-societaires-coop-medias/premiere-mesure/extra`),
    ).toBeUndefined();
  });

  it('declines what is not a dated address', () => {
    expect(parseDatedPath('/llms.txt')).toBeUndefined();
    expect(parseDatedPath('/sources')).toBeUndefined();
    expect(parseDatedPath('/')).toBeUndefined();
    expect(parseDatedPath('/2026-12-11')).toBeUndefined();
  });

  it('round-trips every address the builder emits', () => {
    for (const list of ['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias'] as const) {
      for (const ranking of [undefined, 'premiere-mesure'] as const) {
        const variant = { day: DAY, list, ranking };
        expect(parseDatedPath(htmlPathFor(variant))).toMatchObject({ day: DAY, list, ranking });
        expect(parseDatedPath(markdownPathFor(variant))).toMatchObject({ list, markdown: true });
      }
    }
  });
});

describe('datedPathIsWellFormed', () => {
  it('accepts an address the builder itself emits', () => {
    expect(datedPathIsWellFormed(markdownPathFor({ day: DAY, list: 'presse-francaise' }))).toBe(true);
    expect(datedPathIsWellFormed(htmlPathFor({ day: DAY, list: 'presse-francaise' }))).toBe(true);
    expect(
      datedPathIsWellFormed(
        htmlPathFor({ day: DAY, list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'premiere-mesure' }),
      ),
    ).toBe(true);
  });

  it('rejects an address naming no known list or ranking', () => {
    expect(datedPathIsWellFormed(`/${DAY}/actualites-du-${SUFFIX}/pas-une-liste`)).toBe(false);
  });

  it('rejects a day whose French suffix names another day', () => {
    expect(datedPathIsWellFormed(`/${DAY}/actualites-du-lundi-1-janvier-2024.md`)).toBe(false);
  });

  it('rejects an impossible day', () => {
    expect(datedPathIsWellFormed('/2026-02-31/actualites-du-whatever.md')).toBe(false);
  });
});

describe('canonicalForHome', () => {
  it('names the dated page it is showing, not itself', () => {
    expect(canonicalForHome({ day: '2026-12-12', list: 'presse-francaise', ranking: 'fin-de-journee' })).toBe(
      'https://revue-de-presse.org/2026-12-12/actualites-du-samedi-12-decembre-2026',
    );
  });

  it('keeps a non-default list and ranking, so each reading names its own page', () => {
    expect(
      canonicalForHome({ day: '2026-12-12', list: 'medias-societaires-coop-medias', ranking: 'premiere-mesure' }),
    ).toBe(
      'https://revue-de-presse.org/2026-12-12/actualites-du-samedi-12-decembre-2026' +
        '/medias-societaires-coop-medias/premiere-mesure',
    );
  });

  it('carries the day, so the address it names stops meaning this one tomorrow', () => {
    const a = canonicalForHome({ day: '2026-12-12', list: 'presse-francaise', ranking: 'fin-de-journee' });
    const b = canonicalForHome({ day: '2024-01-01', list: 'presse-francaise', ranking: 'fin-de-journee' });
    expect(a).not.toBe(b);
  });

  it('names exactly what the dated page names for itself', () => {
    const variant = { day: '2026-12-12', list: 'medias-societaires-coop-medias', ranking: 'premiere-mesure' } as const;
    expect(canonicalForHome(variant)).toBe(canonicalForHtml(variant));
  });
});

describe('sourcesPath', () => {
  it('gives the French media the bare address, as a dated page does', () => {
    expect(sourcesPath('presse-francaise')).toBe(SOURCES_PATH_PREFIX);
  });

  it('names every other list by the same slug a dated address uses', () => {
    expect(sourcesPath('medias-societaires-coop-medias')).toBe('/sources/medias-societaires-coop-medias');
    expect(sourcesPath('presse-francaise-et-medias-societaires-coop-medias')).toBe('/sources/presse-francaise-et-medias-societaires-coop-medias');
  });

  it('builds an absolute address from the origin in force', () => {
    expect(sourcesUrlFor('medias-societaires-coop-medias')).toBe(`${SITE_ORIGIN}/sources/medias-societaires-coop-medias`);
  });
});

describe('parseSourcesPath', () => {
  it('reads back every address sourcesPath emits', () => {
    for (const list of ['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias'] as const) {
      expect(parseSourcesPath(sourcesPath(list))).toEqual({ list });
    }
  });

  it('declines a segment naming no list, so the page answers 404', () => {
    expect(parseSourcesPath('/sources/inconnu')).toBeUndefined();
    expect(parseSourcesPath('/sources/medias-societaires-coop-medias/premiere-mesure')).toBeUndefined();
    expect(parseSourcesPath('/sources/')).toBeUndefined();
  });

  it('declines a list named by its id rather than by its slug', () => {
    expect(parseSourcesPath('/sources/fr-coop-medias')).toBeUndefined();
    expect(parseSourcesPath('/sources/fr')).toBeUndefined();
  });

  it('declines an address that is not the sources page', () => {
    expect(parseSourcesPath('/source/123/x')).toBeUndefined();
    expect(parseSourcesPath('/sourcesophie')).toBeUndefined();
  });
});

describe('livePath', () => {
  it('names the French media without a segment, and the others with one', () => {
    expect(livePath('presse-francaise')).toBe('/en-direct');
    expect(livePath('medias-societaires-coop-medias')).toBe('/en-direct/medias-societaires-coop-medias');
    expect(livePath('presse-francaise-et-medias-societaires-coop-medias')).toBe('/en-direct/presse-francaise-et-medias-societaires-coop-medias');
  });

  it('builds an absolute address from the site origin', () => {
    expect(liveUrlFor('medias-societaires-coop-medias')).toBe(`${SITE_ORIGIN}/en-direct/medias-societaires-coop-medias`);
  });
});

describe('parseLivePath', () => {
  it('reads back every address livePath emits', () => {
    for (const list of PUBLISHER_LIST_IDS) {
      expect(parseLivePath(livePath(list))).toEqual({ list });
    }
  });

  it('refuses a segment the site does not advertise', () => {
    expect(parseLivePath('/en-direct/inconnu')).toBeUndefined();
    expect(parseLivePath('/en-direct/fr')).toBeUndefined();
    expect(parseLivePath('/en-direct/fr-coop-medias')).toBeUndefined();
    expect(parseLivePath('/en-direct/medias-societaires-coop-medias/premiere-mesure')).toBeUndefined();
    expect(parseLivePath('/en-direct/')).toBeUndefined();
    expect(parseLivePath('/sources/medias-societaires-coop-medias')).toBeUndefined();
  });
});
