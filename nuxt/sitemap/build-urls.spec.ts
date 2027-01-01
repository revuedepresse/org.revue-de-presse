import { describe, it, expect } from 'vitest';
import {
  formatYmd,
  localizeDate,
  days,
  buildLegacySitemapUrls,
  HIGHLIGHTS_PATH_PREFIX,
  DAY_VARIANTS,
  DAY_VARIANT_SEGMENTS,
  daySegmentsFor,
  firstDayOf,
  LIST_SEGMENTS,
  SOURCES_PATHS,
  SITEMAP_MIN_DATE,
  SITEMAP_SECTIONS,
  sectionOf,
  sitemapSections,
} from './build-urls';
import { titleFor } from '../utils/page-meta-text';
import { SITE_ORIGIN, canonicalForHtml, parseSourcesPath } from '../utils/addresses';

import { parseYearReviewPath, datedPathIsWellFormed } from '../utils/addresses';

// A Markdown variant's loc: `.md` sits on the path, before any query.
import { YEAR_REVIEW_YEARS } from '../utils/year-reviews';

const isMarkdown = (loc: string): boolean => /\.md(\?|$)/.test(loc);

describe('formatYmd', () => {
  it('zero-pads month and day', () => {
    expect(formatYmd(new Date(2025, 0, 5))).toBe('2025-01-05');
  });

  it('renders December correctly', () => {
    expect(formatYmd(new Date(2026, 11, 31))).toBe('2026-12-31');
  });
});

describe('localizeDate', () => {
  it('produces a kebab-case French long date', () => {
    // "1 mai 2026" → "jeudi-1-mai-2026" (or similar; depends on system tz).
    const out = localizeDate('2026-05-01');
    expect(out).toMatch(/^[a-z]+-\d{1,2}-[a-z]+-\d{4}$/);
  });

  it('strips diacritics (e.g. "février" → "fevrier")', () => {
    const out = localizeDate('2026-02-15');
    expect(out).not.toMatch(/[éèàâîôûç]/);
    expect(out).toContain('fevrier');
  });
});

describe('HIGHLIGHTS_PATH_PREFIX', () => {
  it('matches the legacy literal', () => {
    expect(HIGHLIGHTS_PATH_PREFIX).toBe('/actualites-du-');
  });
});

describe('SITEMAP_MIN_DATE', () => {
  it('matches the legacy literal', () => {
    expect(SITEMAP_MIN_DATE).toBe('04 Mar 2025 00:00:00 GMT');
  });
});

describe('days', () => {
  it('returns at least one entry when until equals min date', () => {
    const until = new Date(Date.parse(SITEMAP_MIN_DATE));
    const result = days(until);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0]).toBe('/2025-03-04');
  });

  it('produces leading-slash YYYY-MM-DD strings', () => {
    const until = new Date(Date.parse('10 Mar 2025 00:00:00 GMT'));
    const result = days(until);
    expect(result.every((d) => /^\/\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
  });

  it('covers the whole inclusive range from min to until', () => {
    const until = new Date(Date.parse('06 Mar 2025 00:00:00 GMT'));
    const result = days(until);
    expect(result).toContain('/2025-03-04');
    expect(result).toContain('/2025-03-05');
    expect(result).toContain('/2025-03-06');
  });
});

// Built once for the whole file. buildLegacySitemapUrls() walks every day the
// site has ever published, which is two seconds and grows by a day a day; the
// fifteen call sites below were fifteen identical walks, and the file was
// timing out test by test as the corpus got longer. Nothing here mocks the
// clock, so one walk is the same answer every call would have given.
const allUrls = buildLegacySitemapUrls();

describe('buildLegacySitemapUrls', () => {
  it('emits yesterday first, dated', async () => {
    const urls = allUrls;
    // The freshest settled day leads the file.
    expect(urls[0]?.loc).toContain('/actualites-du-');
    expect(urls[0]?.loc).not.toContain('?');
    expect(urls[0]?.lastmod).toBeDefined();
  });

  it('includes the fixed pages with the day each last changed', async () => {
    const urls = allUrls;
    const byLoc = new Map(urls.map((u) => [u.loc, u]));
    expect(byLoc.get('/fr-FR/mentions-legales')?.lastmod).toBe(
      new Date('2026-05-27').toISOString(),
    );
    expect(byLoc.get('/fr-FR/conditions-utilisation')?.lastmod).toBe(
      new Date('2026-05-27').toISOString(),
    );
    expect(byLoc.get('/fr-FR/nous-contacter')?.lastmod).toBe(
      new Date('2023-03-02').toISOString(),
    );
    expect(byLoc.get('/fr-FR/nous-soutenir')?.lastmod).toBe(
      new Date('2023-03-07').toISOString(),
    );
    expect(byLoc.get('/fr-FR/sources')?.lastmod).toBe(
      new Date('2027-01-01').toISOString(),
    );
  });

  it('leaves out the newsletter pages, only shown in preview', async () => {
    const urls = allUrls;
    expect(urls.filter((u) => u.loc.startsWith('/lettre-quotidienne'))).toEqual([]);
  });

  it('says when each address last changed, and claims nothing a crawler ignores', async () => {
    const urls = allUrls;
    // lastmod is the one element Google reads; changefreq and priority it
    // documents as ignored, and ours said the same thing on every address.
    expect(urls.filter((u) => u.lastmod === undefined)).toEqual([]);
    expect(urls.filter((u) => u.changefreq !== undefined)).toEqual([]);
    expect(urls.filter((u) => u.priority !== undefined)).toEqual([]);
  });

  it('never dates an address later than the day it is about', async () => {
    const urls = allUrls;
    const dated = urls.filter((u) => /^\/(?:fr-FR|en-US)\/\d{4}-\d{2}-\d{2}/.test(u.loc));

    expect(dated.length).toBeGreaterThan(0);
    expect(
      dated.filter((u) => {
        const day = /\/(\d{4}-\d{2}-\d{2})/.exec(u.loc)?.[1] ?? '';

        return (u.lastmod ?? '').slice(0, 10) > day;
      }),
    ).toEqual([]);
  });

  it('uses `loc` (not `url`) per @nuxtjs/sitemap v8 schema', async () => {
    const urls = allUrls;
    expect(urls.every((u) => typeof u.loc === 'string')).toBe(true);
    expect(urls.every((u) => !('url' in u))).toBe(true);
  });

  it('does not include yesterday twice (filtered from days())', async () => {
    const urls = allUrls;
    const yesterdayIso = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    })();
    const matchingYesterday = urls.filter((u) =>
      u.loc.startsWith(`/fr-FR/${yesterdayIso}/actualites-du-`),
    );
    // Once per list and ranking, and no more: days() still filters yesterday
    // out of the archive.
    expect(matchingYesterday.length).toBe(DAY_VARIANT_SEGMENTS.length);
    expect(new Set(matchingYesterday.map((u) => u.loc)).size).toBe(DAY_VARIANT_SEGMENTS.length);
  });

  it('offers yesterday and the sources through each list', async () => {
    const urls = allUrls;
    const locs = urls.map((u) => u.loc);

    expect(LIST_SEGMENTS).toEqual(['', '/medias-societaires-coop-medias', '/presse-francaise-et-medias-societaires-coop-medias']);
    for (const segment of LIST_SEGMENTS) {
      expect(locs.some((loc) => loc.includes('/actualites-du-') && loc.endsWith(segment))).toBe(true);
    }
    expect(SOURCES_PATHS).toEqual([
      '/fr-FR/sources',
      '/fr-FR/sources/medias-societaires-coop-medias',
      '/fr-FR/sources/presse-francaise-et-medias-societaires-coop-medias',
      '/en-US/sources',
    ]);
    for (const path of SOURCES_PATHS) expect(locs).toContain(path);
  });

  // The file lists what is asked to be indexed, so nothing in it may name a
  // different address as its canonical.
  it('lists no address that names another as its canonical', async () => {
    const urls = allUrls;
    expect(urls.map((u) => u.loc)).not.toContain('/');
    for (const query of LIST_SEGMENTS) expect(urls.map((u) => u.loc)).not.toContain(`/${query}`);

    // Each dated address in the file is exactly the address that page names
    // for itself, so listing it asks for the page it actually is. Only for a
    // list that had started by that day: the others are rightly absent.
    for (const variant of DAY_VARIANTS.filter((v) => '2025-03-04' >= firstDayOf(v.list))) {
      const self = canonicalForHtml({ day: '2025-03-04', ...variant });
      expect(urls.map((u) => u.loc)).toContain(self.replace(SITE_ORIGIN, ''));
    }
  });

  it('archives every day once per list and ranking', async () => {
    const urls = allUrls;
    const dated = urls.filter((u) => u.loc.includes('/actualites-du-'));
    const firstDay = dated.filter((u) => u.loc.startsWith('/fr-FR/2025-03-04/'));

    expect(
      firstDay.map((u) => u.loc.replace(/^\/fr-FR\/2025-03-04\/actualites-du-[^/]+/, '')),
    ).toEqual(DAY_VARIANT_SEGMENTS);
    expect(dated.length % DAY_VARIANT_SEGMENTS.length).toBe(0);
    // A day carries the same lastmod whichever list and ranking read it.
    expect(new Set(firstDay.map((u) => u.lastmod)).size).toBe(1);
  });

  // The two rankings of a day are different documents — sampled across four
  // days they share between 3 and 8 of their 10 posts — and the title names
  // the ranking whenever the address does, so each is worth indexing on its
  // own. The default ranking is spelled by its absence, exactly as the French
  // list is: writing it out would address the same page twice.
  it('carries both rankings of a day, the default spelled by its absence', async () => {
    const urls = allUrls;
    const locs = urls.map((u) => u.loc);
    const day = '/fr-FR/2025-03-04/actualites-du-mardi-4-mars-2025';
    const md = urls.filter((u) => isMarkdown(u.loc) && u.loc.includes('/actualites-du-'));

    expect(DAY_VARIANT_SEGMENTS).toEqual([
      '',
      '/premiere-mesure',
      '/medias-societaires-coop-medias',
      '/medias-societaires-coop-medias/premiere-mesure',
      '/presse-francaise-et-medias-societaires-coop-medias',
      '/presse-francaise-et-medias-societaires-coop-medias/premiere-mesure',
    ]);
    for (const segment of DAY_VARIANT_SEGMENTS) expect(locs).toContain(`${day}${segment}`);
    expect(locs.filter((loc) => loc.includes('fin-de-journee'))).toEqual([]);
  });

  it('advertises the English edition in English', () => {
    expect(daySegmentsFor('en-US')).toEqual(['', '/first-measure']);
    expect(daySegmentsFor('fr-FR').every((segment) => !segment.includes('first-measure'))).toBe(
      true,
    );
    const urls = allUrls;
  });

  // Six addresses for a day are only worth advertising if a reader can tell
  // them apart: the title names the list and the ranking whenever the address
  // does. Asserted over the very variants the file lists, so adding a reading
  // without giving it a title of its own fails here rather than in the index.
  it('gives every address it advertises for a day a title of its own', () => {
    const titles = DAY_VARIANTS.map((variant) => titleFor({ day: '2025-03-04', ...variant }));
    expect(new Set(titles).size).toBe(DAY_VARIANTS.length);
    expect(titles).toContain('Revue de presse du mardi 4 mars 2025');
    expect(titles).toContain('Revue de presse du mardi 4 mars 2025 — première mesure');
    expect(titles).toContain(
      'Revue de presse du mardi 4 mars 2025 — Médias français + Coop-médias, première mesure',
    );
  });

  // A sitemap is the list of addresses asked to be indexed. Every Markdown
  // address answers with `Link: <html>; rel="canonical"`, which disclaims
  // itself in favour of the page, so listing one asks Google to index an
  // address that tells it not to. Agents reach the Markdown through llms.txt,
  // which states the rule and links the current day, not through this file.
  it('lists no Markdown address, each having named the page as its canonical', async () => {
    const urls = allUrls;
    expect(urls.filter((u) => isMarkdown(u.loc))).toEqual([]);
  });

  it('gives a day one lastmod across every address it has', async () => {
    const urls = allUrls;
    const day = '/fr-FR/2025-03-04/';
    const lastmods = new Set(
      urls.filter((u) => u.loc.startsWith(day)).map((u) => u.lastmod),
    );
    expect(lastmods.size).toBe(1);
  });

  it('never lists the same address twice', async () => {
    const urls = allUrls;
    expect(new Set(urls.map((u) => u.loc)).size).toBe(urls.length);
  });

  it("does not include today (today's content is not yet published)", async () => {
    const urls = allUrls;
    const todayIso = (() => {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    })();
    const matchingToday = urls.filter((u) => u.loc.startsWith(`/fr-FR/${todayIso}/`));
    expect(matchingToday.length).toBe(0);
  });

  // The module that writes the file escapes each address itself: one escaped
  // here would be escaped twice, and lead nowhere.
  it('hands over addresses that are not escaped yet', async () => {
    expect(allUrls.filter((u) => u.loc.includes('%'))).toEqual([]);
  });

  it('lists no address carrying a query', async () => {
    expect(allUrls.filter((u) => u.loc.includes('?'))).toEqual([]);
  });

  it('advertises only sources addresses a route can answer', async () => {
    const urls = allUrls;
    // Matched by what a sources route can read, not by a literal prefix:
    // each edition carries its own, and only the French one starts /sources.
    const sources = urls.filter((u) => parseSourcesPath(u.loc) !== undefined);
    expect(sources.map((u) => u.loc).sort()).toEqual([...SOURCES_PATHS].sort());
    for (const url of sources) expect(parseSourcesPath(url.loc)).toBeDefined();
  });
});

describe('a list that started later', () => {
  it('is never advertised on a day before its first', async () => {
    // The US edition began collecting long after the French lists. Offering
    // its archive back to March 2025 would publish addresses that can only
    // answer an empty day.
    const { PUBLISHER_LISTS } = await import('@revue-de-presse/addresses');
    const urls = allUrls;

    for (const list of PUBLISHER_LISTS) {
      const [y, m, d] = list.firstDay;
      const first = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const prefix = `/${list.locale}`;
      const datedForList = urls
        .filter((u) => u.loc.includes('/actualites-du-') && u.loc.startsWith(`${prefix}/2`))
        .map((u) => u.loc.slice(prefix.length + 1, prefix.length + 11));

      for (const day of datedForList) expect(day >= first).toBe(true);
    }
  });
});

describe('the year review in the sitemap', () => {
  const locs = () => allUrls.map((u) => u.loc);

  it('advertises every year and list, in HTML', () => {
    expect(locs()).toContain('/fr-FR/revue-de-l-annee-2026');
    expect(locs()).toContain('/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias');
    expect(locs()).toContain('/fr-FR/revue-de-l-annee-2025');
  });

  it('advertises no year the registry does not carry', () => {
    expect(locs().join('\n')).not.toContain('revue-de-l-annee-2027');
  });

  it('still emits each review itself, and no Markdown one', () => {
    const reviews = locs().filter((l) => l.includes('revue-de-l-annee'));
    expect(reviews.filter((l) => !/\/(?:chronologie|carte|sujets)(?:\/|$)/.test(l))).toHaveLength(6);
    expect(reviews.filter((l) => l.endsWith('.md'))).toEqual([]);
  });

  it('advertises the periods of the review, and no view that names another as its canonical', () => {
    const reviews = locs().filter((l) => /revue-de-l-annee|year-in-review/.test(l));
    expect(reviews.filter((l) => l.includes('/semaine/')).length).toBeGreaterThan(40);
    expect(reviews.filter((l) => l.includes('/mois/')).length).toBeGreaterThan(9);
    expect(reviews.filter((l) => /\/(?:carte|sujets|map|topics)(?:\/|$)/.test(l))).toEqual([]);
  });

  it('advertises each address once', () => {
    const reviews = locs().filter((l) => /revue-de-l-annee|year-in-review/.test(l));
    expect(new Set(reviews).size).toBe(reviews.length);
  });

  it('never puts a ranking on a year-review address', () => {
    locs()
      .filter((l) => l.includes('revue-de-l-annee'))
      .forEach((l) => expect(l).not.toContain('classement'));
  });
});

describe('the home pages and the months in the sitemap', () => {
  const locs = allUrls.map((u) => u.loc);

  it('lists the home page of each edition', () => {
    expect(locs).toContain('/fr-FR');
    expect(locs).toContain('/en-US');
  });

  it('lists every month of every list', () => {
    expect(locs).toContain('/fr-FR/archives/2025-03');
    expect(locs).toContain('/fr-FR/archives/2025-03/medias-societaires-coop-medias');
    expect(locs).toContain('/en-US/archive/2025-03');
  });
});

describe('the files the sitemap is split into', () => {
  const sections = sitemapSections();

  it('hold every address between them, each once', () => {
    const held = SITEMAP_SECTIONS.flatMap((name) => sections[name].map((u) => u.loc));
    expect(held.sort()).toEqual(allUrls.map((u) => u.loc).sort());
  });

  it('are none of them empty', () => {
    for (const name of SITEMAP_SECTIONS) expect(sections[name].length, name).toBeGreaterThan(0);
  });

  it('tell the kinds of page apart', () => {
    const day = '/fr-FR/2025-03-04/actualites-du-mardi-4-mars-2025';
    expect(sectionOf(`${day}/medias-societaires-coop-medias`)).toBe('days');
    expect(sectionOf(`${day}/premiere-mesure`)).toBe('first-measure');
    expect(sectionOf('/en-US/2025-03-04/news-of-tuesday-march-4-2025/first-measure')).toBe('first-measure');
    expect(sectionOf('/en-US/year-in-review-2026/timeline/month/2026-01')).toBe('year-review');
    expect(sectionOf('/fr-FR/archives/2025-03')).toBe('pages');
    expect(sectionOf('/fr-FR')).toBe('pages');
  });
});
