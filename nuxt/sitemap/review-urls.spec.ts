// What the sitemap advertises of the review: every view that stands for
// itself. A view is advertised only where the data behind it exists, so the
// sitemap never sends a crawler to a keyword that year never carried.

import { describe, expect, it } from 'vitest';
import { reviewSitemapAddresses, type ReviewSources } from './review-urls';

const sources: ReviewSources = {
  periods: {
    'presse-francaise': {
      weeks: [
        { key: '2025-03-03', year: 2025 },
        { key: '2025-12-29', year: 2026 },
        { key: '2026-01-05', year: 2026 },
      ],
      months: [
        { key: '2025-03', year: 2025 },
        { key: '2026-01', year: 2026 },
      ],
    },
    us: { weeks: [{ key: '2026-01-05', year: 2026 }], months: [{ key: '2026-01', year: 2026 }] },
  },
  maps: {
    'presse-francaise': {
      subjects: [{ label: 'dessin', from: '2025-03-03', to: '2026-12-21' }],
      outlets: [{ handle: 'mediapart.fr', years: [2026] }],
      holders: ['vincent-bollore'],
    },
    us: {
      subjects: [{ label: 'housing', from: '2026-01-05', to: '2026-12-21' }],
      outlets: [{ handle: 'propublica.org', years: [2026] }],
      holders: [],
    },
  },
};

const pathsFor = (year: number, list: string): string[] =>
  reviewSitemapAddresses([{ year, list }], sources).map((a) => a.path);

describe('the views of the review the sitemap advertises', () => {
  it('advertises the review itself', () => {
    expect(pathsFor(2026, 'presse-francaise')).toContain('/fr-FR/revue-de-l-annee-2026');
  });

  it('advertises each week of that year, and no other year’s', () => {
    const paths = pathsFor(2026, 'presse-francaise');
    expect(paths).toContain('/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2026-01-05');
    expect(paths).toContain('/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2025-12-29');
    expect(paths.filter((p) => p.includes('/semaine/'))).toHaveLength(2);
    expect(pathsFor(2025, 'presse-francaise').filter((p) => p.includes('/semaine/'))).toHaveLength(1);
  });

  it('advertises each month of that year', () => {
    expect(pathsFor(2025, 'presse-francaise')).toContain(
      '/fr-FR/revue-de-l-annee-2025/chronologie/mois/2025-03',
    );
  });

  it('advertises a keyword on the map and in the publications feed', () => {
    const paths = pathsFor(2026, 'presse-francaise');
    expect(paths).toContain('/fr-FR/revue-de-l-annee-2026/carte/mot-clef/dessin');
    expect(paths).toContain('/fr-FR/revue-de-l-annee-2026/sujets/mot-clef/dessin');
  });

  it('advertises an outlet only for a year it carried something', () => {
    expect(pathsFor(2026, 'presse-francaise')).toContain(
      '/fr-FR/revue-de-l-annee-2026/carte/media/mediapart.fr',
    );
    expect(pathsFor(2025, 'presse-francaise')).not.toContain(
      '/fr-FR/revue-de-l-annee-2025/carte/media/mediapart.fr',
    );
  });

  it('advertises a keyword only for a year it spans', () => {
    expect(pathsFor(2025, 'us').filter((p) => p.includes('/keyword/'))).toEqual([]);
  });

  it('advertises an investor where the holdings are recorded', () => {
    expect(pathsFor(2026, 'presse-francaise')).toContain(
      '/fr-FR/revue-de-l-annee-2026/carte/actionnaire/vincent-bollore',
    );
  });

  it('advertises no investor for an edition with no holdings recorded', () => {
    expect(pathsFor(2026, 'us').filter((p) => p.includes('/shareholder/'))).toEqual([]);
  });

  it('writes the US edition in its own words', () => {
    expect(pathsFor(2026, 'us')).toContain('/en-US/year-in-review-2026/map/keyword/housing');
  });

  it('advertises each address once', () => {
    const paths = reviewSitemapAddresses(
      [
        { year: 2025, list: 'presse-francaise' },
        { year: 2026, list: 'presse-francaise' },
        { year: 2026, list: 'us' },
      ],
      sources,
    ).map((a) => a.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('says when each view last changed', () => {
    const [first] = reviewSitemapAddresses([{ year: 2025, list: 'presse-francaise' }], sources);
    expect(first?.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
