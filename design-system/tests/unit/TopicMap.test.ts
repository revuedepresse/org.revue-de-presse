import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('TopicMap — the drawing is decoration, the table is the data', () => {
  const componentPath = join(root, 'src/components/TopicMap.vue');

  const props = {
    figureId: 'carte-des-sujets',
    caption: 'Carte des sujets — 2025 / 2026',
    years: [2025, 2026],
    articles: 6543,
    regions: 60,
    dots: [
      { id: 0, label: 'gaza, israël', cx: 10, cy: 10, r: 7, articles: 248 },
      { id: 1, label: 'grève, syndicats', cx: 80, cy: 70, r: 4, articles: 100 },
    ],
    links: [
      { from: 0, to: 1, x1: 10, y1: 10, x2: 80, y2: 70, shared: ['Gaza', 'Israël'] },
    ],
    rows: [
      {
        id: 0,
        label: 'gaza, israël',
        entities: ['Gaza', 'Israël'],
        articles: 248,
        direction: 'down',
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

  it('wraps the drawing and the table in one figure, under one caption', async () => {
    const html = await render();
    expect(html).toContain('<figure');
    expect(html).toContain('Carte des sujets — 2025 / 2026');
  });

  it('hides the drawing from assistive technology, which reads the table instead', async () => {
    const html = await render();
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<svg[^>]*focusable="false"/);
  });

  it('draws one dot per region and one line per link', async () => {
    const html = await render();
    expect([...html.matchAll(/<circle/g)]).toHaveLength(2);
    expect([...html.matchAll(/<line/g)]).toHaveLength(1);
  });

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

  it('says how much of the year it placed, so the figure states its ground', async () => {
    const html = await render();
    expect(html).toMatch(/6[\s\u00a0]?543/);
    expect(html).toContain('60');
  });

  it('says which way a region moved in words, not only by an arrow', async () => {
    const html = await render();
    // The direction is a glyph in the cell and a word for the screen reader.
    expect(html).toContain('en hausse');
    expect(html).toContain('en baisse');
  });

  it('renders nothing but the caption when the map has no regions', async () => {
    const html = await render({ dots: [], links: [], rows: [], regions: 0, articles: 0 });
    expect(html).not.toContain('<circle');
    expect(html).toContain('Carte des sujets');
  });
});

describe('TopicMap — the figure fits a 320-pixel screen', () => {
  const sheet = join(root, 'src/styles/components.css');

  it('keeps the direction wording out of the way when the column cannot hold it', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(sheet, 'utf-8');
    const narrow = css.slice(css.indexOf('/* Topic map */'), css.indexOf('/* Checkbox */'));
    // Measured in a browser at 320px: the words "en hausse" and "en baisse"
    // in a fifth column pushed the document to 356px wide.
    expect(narrow).toMatch(/@container[^{]*\{[\s\S]*rdp-topic-map__move-word[\s\S]*clip-path/);
  });

  it('keeps the drawing from growing without bound on a wide screen', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(sheet, 'utf-8');
    expect(css).toMatch(/rdp-topic-map__plot \{[^}]*max-inline-size/);
  });
});
