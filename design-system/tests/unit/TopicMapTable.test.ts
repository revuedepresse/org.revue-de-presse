import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('TopicMapTable — the figures, stated', () => {
  const componentPath = join(root, 'src/components/TopicMapTable.vue');

  const props = {
    figureId: 'carte-des-sujets',
    caption: 'Carte des sujets — 2025 / 2026',
    years: [2025, 2026],
    rows: [
      {
        id: 0,
        label: 'gaza, israël',
        entities: ['Gaza', 'Israël'],
        articles: 248,
        direction: 'down',
        outlets: ['mediapart.fr', 'afp.com'],
        years: [
          { year: 2025, articles: 147, engagement: 2000 },
          { year: 2026, articles: 101, engagement: 1500 },
        ],
      },
      {
        id: 1,
        label: 'grève, syndicats',
        entities: ['CGT'],
        articles: 100,
        direction: 'up',
        outlets: ['humanite.fr'],
        years: [
          { year: 2025, articles: 40, engagement: 500 },
          { year: 2026, articles: 60, engagement: 900 },
        ],
      },
    ],
  };

  async function render(overrides: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(
      createSSRApp({ render: () => h(component, { ...props, ...overrides }) }),
    );
  }

  it('states every region in the table, with both years', async () => {
    const html = await render();
    expect(html).toContain('gaza, israël');
    expect(html).toContain('grève, syndicats');
    expect(html).toContain('147');
    expect(html).toContain('101');
  });

  it('heads each year column with the year itself', async () => {
    const html = await render();
    expect(html).toMatch(/<th[^>]*scope="col"[^>]*>\s*2025\s*<\/th>/);
    expect(html).toMatch(/<th[^>]*scope="col"[^>]*>\s*2026\s*<\/th>/);
  });

  it('names each region row as a row header, not as data', async () => {
    const html = await render();
    expect(html).toMatch(/<th[^>]*scope="row"/);
  });

  it('says which way a region moved in words, not only by an arrow', async () => {
    const html = await render();
    // The direction is a glyph in the cell and a word for the screen reader.
    expect(html).toContain('en hausse');
    expect(html).toContain('en baisse');
  });
});

describe('TopicMapTable — subjects under their family', () => {
  const componentPath = join(root, 'src/components/TopicMapTable.vue');

  const rows = [
    {
      id: 0,
      label: 'Gaza',
      entities: ['Gaza'],
      articles: 248,
      direction: 'down',
      outlets: ['afp.com'],
      years: [
        { year: 2025, articles: 147, engagement: 2000 },
        { year: 2026, articles: 101, engagement: 1500 },
      ],
    },
    {
      id: 1,
      label: 'grève',
      entities: ['CGT'],
      articles: 100,
      direction: 'up',
      outlets: ['humanite.fr'],
      years: [
        { year: 2025, articles: 40, engagement: 500 },
        { year: 2026, articles: 60, engagement: 900 },
      ],
    },
  ];

  const groups = [
    {
      id: 0,
      label: 'guerre',
      articles: 248,
      direction: 'down',
      years: [
        { year: 2025, articles: 147 },
        { year: 2026, articles: 101 },
      ],
      rows: [rows[0]],
    },
    {
      id: 1,
      label: 'social',
      articles: 100,
      direction: 'up',
      years: [
        { year: 2025, articles: 40 },
        { year: 2026, articles: 60 },
      ],
      rows: [rows[1]],
    },
  ];

  async function render(overrides: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(
      createSSRApp({
        render: () =>
          h(component, {
            figureId: 'carte-des-sujets',
            caption: 'Carte des sujets — 2025 / 2026',
            years: [2025, 2026],
            rows,
            ...overrides,
          }),
      }),
    );
  }

  it('heads each family with its own name and total', async () => {
    const html = await render({ groups });
    expect(html.match(/data-test="family-row"/g)).toHaveLength(2);
    expect(html).toContain('guerre');
    expect(html).toContain('social');
  });

  it('keeps every subject, under the family it belongs to', async () => {
    const html = await render({ groups });
    expect(html.indexOf('guerre')).toBeLessThan(html.indexOf('Gaza'));
    expect(html.indexOf('Gaza')).toBeLessThan(html.indexOf('social'));
    expect(html.indexOf('social')).toBeLessThan(html.indexOf('grève'));
  });

  it('states a family as a heading for the rows beneath it', async () => {
    const html = await render({ groups });
    expect(html).toContain('scope="rowgroup"');
  });

  it('reads as one list of subjects when there are no families', async () => {
    const html = await render();
    expect(html).not.toContain('data-test="family-row"');
    expect(html).toContain('Gaza');
    expect(html).toContain('grève');
  });
});
