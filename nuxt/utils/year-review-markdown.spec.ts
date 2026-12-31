import { describe, expect, it } from 'vitest';
import { renderYearReviewMarkdown } from './year-review-markdown';
import { buildBundle } from './year-review-bundle';
import { aggregateYear, type SnapshotRecord } from './year-review';
import { customChartGeometry } from './adapters/custom/geometry';

const daysOf = (year: number, count: number, handles: string[]) =>
  // From 4 March, so the days fall inside the window the comparison uses.
  Array.from({ length: count }, (_, i) => {
    const day = new Date(Date.UTC(year, 2, 4 + i)).toISOString().slice(0, 10);
    return {
      day,
      records: handles.map(
        (handle, rank): SnapshotRecord => ({
          screen_name: handle,
          likes: 10 - rank,
          reposts: 2,
          date: `${day}T09:00:00`,
        }),
      ),
    };
  });

const previous = aggregateYear({
  year: 2025,
  list: 'presse-francaise',
  days: daysOf(2025, 10, ['afp.com', 'lemonde.fr']),
});

const bundle = buildBundle({
  geometry: customChartGeometry,
  year: 2026,
  list: 'presse-francaise',
  days: daysOf(2026, 352, ['afp.com', 'lemonde.fr', 'mediapart.fr']),
  previousWindowed: previous,
});

describe('renderYearReviewMarkdown', () => {
  it('leads with frontmatter naming the canonical HTML address', () => {
    const md = renderYearReviewMarkdown({ variant: { year: 2026, list: 'presse-francaise' }, bundle });
    expect(md.startsWith('---\n')).toBe(true);
    expect(md).toContain('https://revue-de-presse.org/fr-FR/revue-de-l-annee-2026');
  });

  it('renders the standings as a table, which is what Markdown is for here', () => {
    const md = renderYearReviewMarkdown({ variant: { year: 2026, list: 'presse-francaise' }, bundle });
    expect(md).toMatch(/\|\s*Média\s*\|/);
    expect(md).toContain('afp.com');
  });

  it('states the collected-day count beside the totals', () => {
    expect(
      renderYearReviewMarkdown({ variant: { year: 2026, list: 'presse-francaise' }, bundle }),
    ).toMatch(/352/);
  });

  it('carries no SVG, no coordinates and no post text', () => {
    const md = renderYearReviewMarkdown({ variant: { year: 2026, list: 'presse-francaise' }, bundle });
    expect(md).not.toContain('<svg');
    expect(md).not.toContain('viewBox');
    expect(md).not.toMatch(/"path"|\bM0,/);
  });

  it('reports the year-over-year movements when a comparison exists', () => {
    const md = renderYearReviewMarkdown({ variant: { year: 2026, list: 'presse-francaise' }, bundle });
    expect(md).toMatch(/2025/);
    expect(md).toContain('mediapart.fr');
  });

  it('omits the comparison section when there is none', () => {
    const alone = buildBundle({
      geometry: customChartGeometry,
      year: 2025,
      list: 'presse-francaise',
      days: daysOf(2025, 10, ['afp.com']),
    });
    const md = renderYearReviewMarkdown({ variant: { year: 2025, list: 'presse-francaise' }, bundle: alone });
    expect(md).not.toMatch(/Comparaison/i);
  });

  it('names the list in the frontmatter title for a non-default list', () => {
    const md = renderYearReviewMarkdown({
      variant: { year: 2026, list: 'medias-societaires-coop-medias' },
      bundle,
    });
    expect(md).toContain('Coop-médias');
    expect(md).toContain('list: medias-societaires-coop-medias');
  });

  describe('for the US list', () => {
    const us = { year: 2026, list: 'us' } as const;

    for (const equalLength of [true, false]) {
      it(`is written in English, ${equalLength ? 'equal' : 'unequal'} periods`, () => {
        const comparison = bundle.comparison!;
        const md = renderYearReviewMarkdown({
          variant: us,
          bundle: {
            ...bundle,
            comparison: {
              ...comparison,
              sharedWindow: { ...comparison.sharedWindow, equalLength },
            },
          },
        });

        expect(md).toContain('The US media outlets most relayed on Bluesky in 2026');
        expect(md).toContain('## 2026 standings');
        expect(md).toContain('March 4 to December 18');
        expect(md).not.toMatch(/[àâçéèêîôûœ]|\b(les|des|sur|jours|Rang)\b| %/i);
      });
    }

    it('names the terms of its own edition', () => {
      expect(renderYearReviewMarkdown({ variant: us, bundle })).toContain(
        '\nterms: https://revue-de-presse.org/en-US/terms-of-use\n',
      );
    });
  });
});
