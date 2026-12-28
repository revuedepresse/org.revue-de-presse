// @vitest-environment happy-dom
// The field suggests what to type. A fixed pair of words goes stale the
// moment the clustering changes — it offered « éducation » after a rebuild
// that had no such subject, and typing it answered "no keyword contains…",
// which reads as a broken search. The words come from the map instead.

import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const row = (id: number, label: string) => ({
  id,
  label,
  entities: [label],
  articles: 100 - id,
  direction: 'steady' as const,
  years: [
    { year: 2025, articles: 40, engagement: 100 },
    { year: 2026, articles: 60 - id, engagement: 200 },
  ],
  outlets: [{ handle: 'nytimes.com', articles: 12 }],
  others: 0,
});

const table = (labels: string[]) =>
  mount(TopicMapTable, {
    props: {
      figureId: 'carte-des-sujets',
      caption: 'Keyword map — 2026',
      years: [2025, 2026],
      rows: labels.map((label, at) => row(at, label)),
    },
  });

describe('what the keyword field suggests', () => {
  it('offers words this very map carries', () => {
    const page = table(['élèves', 'prison', 'Paris']);
    const offered = page.find('[data-test="subject-search"]').attributes('placeholder') ?? '';

    expect(offered).toContain('élèves');
    expect(offered).toContain('prison');
  });

  it('offers the map’s own words when the map is another one', () => {
    const page = table(['Trump', 'Epstein', 'Iran']);
    const offered = page.find('[data-test="subject-search"]').attributes('placeholder') ?? '';

    expect(offered).toContain('Trump');
    expect(offered).not.toContain('élèves');
  });

  it('says nothing in particular when the map carries nothing', () => {
    const page = table([]);

    expect(page.find('[data-test="subject-search"]').attributes('placeholder')).toBeTruthy();
  });
});
