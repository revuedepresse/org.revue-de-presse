import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('TopicMap — the drawing is decoration, the table is the data', () => {
  const componentPath = join(root, 'src/components/TopicMapPlot.vue');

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
    // One drawn node per region, each with its own target.
    expect([...html.matchAll(/data-test="dot"/g)]).toHaveLength(2);
    expect([...html.matchAll(/data-test="target"/g)]).toHaveLength(2);
    expect([...html.matchAll(/<line/g)]).toHaveLength(1);
  });



  // The drawing carries aria-hidden, so on this tab a reader who cannot see
  // it is left with the caption alone. The figure therefore says where the
  // same regions are read as a table, which is the detailed description
  // RGAA 5 asks a complex image for.
  it('says where the same data is read as a table', async () => {
    const html = await render();
    expect(html).toMatch(/Mots-clefs/);
    expect(html).toMatch(/tableau/i);
  });

  it('says how much of the year it placed, so the figure states its ground', async () => {
    const html = await render();
    expect(html).toMatch(/6[\s\u00a0]?543/);
    expect(html).toContain('60');
  });

  it('renders nothing but the caption when the map has no regions', async () => {
    const html = await render({ dots: [], links: [], rows: [], regions: 0, articles: 0 });
    expect(html).not.toContain('<circle');
    expect(html).toContain('Carte des sujets');
  });
});

describe('TopicMap — families of subjects', () => {
  const componentPath = join(root, 'src/components/TopicMapPlot.vue');

  async function render(overrides: Record<string, unknown>): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(
      createSSRApp({
        render: () =>
          h(component, {
            figureId: 'carte-des-sujets',
            caption: 'Carte des sujets',
            articles: 348,
            regions: 3,
            links: [],
            ...overrides,
          }),
      }),
    );
  }

  const dots = [
    { id: 0, label: 'Gaza', cx: 10, cy: 10, r: 7, articles: 248, family: 0 },
    { id: 1, label: 'Iran', cx: 20, cy: 14, r: 4, articles: 60, family: 0 },
    { id: 2, label: 'grève', cx: 80, cy: 70, r: 4, articles: 40, family: 1 },
  ];
  const families = [
    { id: 0, label: 'guerre', articles: 308 },
    { id: 1, label: 'social', articles: 40 },
  ];

  // A family is a cluster, not a subject: naming one after its heaviest term
  // ("Poutine" over five keywords) reads as a claim the clustering never made.
  it('draws one ring per family, unnamed, around the subjects it holds', async () => {
    const html = await render({ dots, families });
    expect(html.match(/data-test="family"/g)).toHaveLength(2);
    expect(html).not.toContain('guerre');
    expect(html).not.toContain('social');
  });

  it('rings nothing when the map has no families', async () => {
    const html = await render({ dots: dots.map(({ family: _f, ...dot }) => dot) });
    expect(html).not.toContain('data-test="family"');
  });

  it('leaves a family whose subjects this list never carried undrawn', async () => {
    const html = await render({ dots: dots.slice(0, 2), families });
    expect(html.match(/data-test="family"/g)).toHaveLength(1);
    expect(html).not.toContain('social');
  });
});

describe('TopicMap — the figure fits a 320-pixel screen', () => {
  const sheet = join(root, 'src/styles/components.css');

  it('keeps the direction wording out of the way at every width', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(sheet, 'utf-8');
    // Measured in a browser at 320px: the words "en hausse" and "en baisse"
    // in a fifth column pushed the document to 356px wide. The signed figure
    // and its bar now say it, and the word is left for anyone listening.
    const rule = /\.rdp-topic-map__move-word \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/clip-path/);
  });

  it('never breaks a subject across two lines', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(sheet, 'utf-8');
    const subject = /\.rdp-topic-map__subject \{([^}]*)\}/.exec(css)?.[1] ?? '';
    // A name broken by a narrow screen reads as two words that are not
    // words: "agricu / lture". The table scrolls in its own box instead.
    expect(subject).toMatch(/white-space:\s*nowrap/);
    const cells = /\.rdp-topic-map__table th,\s*\.rdp-topic-map__table td \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(cells).not.toMatch(/overflow-wrap:\s*anywhere/);
    expect(cells).toMatch(/hyphens:\s*none/);
  });

  it('bounds the drawing by the height it may take, not by the width', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(sheet, 'utf-8');
    const plot = /rdp-topic-map__plot \{([^}]*)\}/.exec(css)?.[1] ?? '';
    // Width is the room the page has; height is what would push the table
    // under the fold, so that is what is capped.
    expect(plot).toMatch(/inline-size:\s*100%/);
    expect(plot).toMatch(/block-size:\s*clamp\(/);
    expect(plot).not.toMatch(/aspect-ratio/);
  });
});
