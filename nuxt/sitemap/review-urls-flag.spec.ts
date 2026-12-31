// The views are advertised only where the edition prefix is written, because
// the two come from one flag. Advertising them while the prefix is off
// publishes addresses whose pages name a different canonical — the build
// generates the sitemap and the request writes the canonical, so a build and
// a runtime that disagree about the flag disagree about every address.

import { describe, expect, it } from 'vitest';
import { reviewSitemapAddresses } from './review-urls';
import type { ReviewSources } from './review-urls';

const sources: ReviewSources = {
  periods: { 'presse-francaise': { weeks: [{ key: '2026-01-05', year: 2026 }], months: [{ key: '2026-01', year: 2026 }] } },
  maps: {
    'presse-francaise': {
      subjects: [{ label: 'dessin', from: '2025-03-03', to: '2026-12-21' }],
      outlets: [{ handle: 'mediapart.fr', years: [2026] }],
      holders: ['vincent-bollore'],
    },
  },
};

const pathsWith = (enabled: boolean): string[] =>
  reviewSitemapAddresses([{ year: 2026, list: 'presse-francaise' }], sources, undefined, enabled).map(
    (a) => a.path,
  );

describe('advertising the views of the review', () => {
  it('advertises them once the edition flag is on', () => {
    const paths = pathsWith(true);
    expect(paths.filter((p) => /-2026\//.test(p)).length).toBeGreaterThan(4);
    expect(paths.some((p) => p.includes('/actionnaire/'))).toBe(true);
  });

  // The spelling of the prefix is the flag's too, and comes from the ambient
  // one rather than from this argument: what is asserted here is that the
  // views are withheld, not how the one surviving address is written.
  it('advertises the review alone while the flag is off', () => {
    const paths = pathsWith(false);
    expect(paths).toHaveLength(1);
    expect(paths[0]).toContain('revue-de-l-annee-2026');
  });

  it('never advertises a view whose prefix the flag withholds', () => {
    expect(pathsWith(false).filter((p) => /-2026\//.test(p))).toEqual([]);
  });
});
