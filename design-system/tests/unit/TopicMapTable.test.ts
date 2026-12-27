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
        outlets: [
          { handle: 'mediapart.fr', articles: 2, avatar: 'https://cdn.example/m.jpg' },
          { handle: 'afp.com', articles: 1 },
        ],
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
        outlets: [{ handle: 'humanite.fr', articles: 2 }],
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


  // A press whose picture never arrived keeps its place in the line of faces.
  it('stands a disc with the outlet’s initial where a face is missing', async () => {
    const html = await render({
      rows: [{ ...props.rows[0], outlets: [{ handle: 'marsactu.fr', articles: 12 }] }],
    });
    expect(html).toContain('rdp-topic-map__carrier-stand');
    expect(html).toContain('>M<');
    expect(html).not.toContain('>marsactu.fr<');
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

  it('says which way a region moved in words, not only by an arrow', async () => {
    const html = await render();
    // The direction is a glyph in the cell and a word for the screen reader.
    expect(html).toContain('en hausse');
    expect(html).toContain('en baisse');
  });
  it('shows the face of each outlet beside its name, and what it carried', async () => {
    const html = await render({});
    expect(html).toContain('https://cdn.example/m.jpg');
    expect(html).toContain('mediapart.fr');
    // The tally says how much of the subject that outlet carried, so the
    // reader is not left weighing two names as if they were equal.
    expect(html).toMatch(/mediapart\.fr[\s\S]{0,200}>2</);
  });

  it('drops the total beside a single year, which would state it twice', async () => {
    const html = await render({ only: 2026 });
    expect(html).not.toContain('Articles');
    expect((html.match(/101/g) ?? []).length).toBe(1);
  });
});

describe('TopicMapTable — how a subject moved, read at a glance', () => {
  const componentPath = join(root, 'src/components/TopicMapTable.vue');

  const rows = [
    {
      id: 0,
      label: 'Gaza',
      entities: [],
      articles: 248,
      direction: 'down',
      outlets: [],
      delta: -46,
      share: 1,
      years: [
        { year: 2025, articles: 147, engagement: 1 },
        { year: 2026, articles: 101, engagement: 1 },
      ],
    },
    {
      id: 1,
      label: 'grève',
      entities: [],
      articles: 100,
      direction: 'up',
      outlets: [],
      delta: 20,
      share: 0.5,
      years: [
        { year: 2025, articles: 40, engagement: 1 },
        { year: 2026, articles: 60, engagement: 1 },
      ],
    },
  ];

  async function render(): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(
      createSSRApp({
        render: () =>
          h(component, {
            figureId: 'carte-des-sujets',
            caption: 'Carte des sujets',
            years: [2025, 2026],
            rows,
          }),
      }),
    );
  }

  it('states the move itself, signed, rather than leaving it to be subtracted', async () => {
    const html = await render();
    expect(html).toContain('+20');
    expect(html).toMatch(/[-−]46/);
  });

  it('draws each move to the same scale, from the middle of the column', async () => {
    const html = await render();
    const bars = [...html.matchAll(/data-test="move-bar"[^>]*style="([^"]*)"/g)].map(
      (match) => match[1],
    );
    expect(bars).toHaveLength(2);
    expect(bars[0]).toContain('50%');
    expect(bars[1]).toContain('25%');
  });

  it('keeps the direction in words for a reader who hears the table', async () => {
    const html = await render();
    expect(html).toContain('en hausse');
    expect(html).toContain('en baisse');
  });
});

describe('TopicMapTable — one year at a time', () => {
  const componentPath = join(root, 'src/components/TopicMapTable.vue');

  const rows = [
    {
      id: 0,
      label: 'Gaza',
      entities: [],
      articles: 101,
      direction: 'down',
      outlets: [],
      delta: -46,
      share: 1,
      years: [
        { year: 2025, articles: 147, engagement: 1 },
        { year: 2026, articles: 101, engagement: 1 },
      ],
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
            caption: 'Carte des sujets',
            years: [2025, 2026],
            rows,
            ...overrides,
          }),
      }),
    );
  }

  it('heads the table with the year on screen alone', async () => {
    const html = await render({ only: 2026 });
    expect(html).toContain('2026');
    expect(html).not.toContain('>2025<');
  });

  it('drops the total beside a single year, which would state it twice', async () => {
    const html = await render({ only: 2026 });
    expect(html).not.toContain('Articles');
    expect((html.match(/101/g) ?? []).length).toBe(1);
  });

  it('keeps both years when the reader asked for both', async () => {
    const html = await render();
    expect(html).toContain('>2025<');
    expect(html).toContain('>2026<');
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
      outlets: [{ handle: 'afp.com', articles: 1 }],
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
      outlets: [{ handle: 'humanite.fr', articles: 2 }],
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

  it('serves the families in order, folded, with their subjects to come', async () => {
    const html = await render({ groups });
    expect(html.indexOf('guerre')).toBeLessThan(html.indexOf('social'));
    expect(html).not.toContain('data-test="subject-row"');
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

  const withFace = {
    groups: [],
    rows: [
      {
        ...rows[0],
        outlets: [{ handle: 'mediapart.fr', articles: 2, avatar: 'https://cdn.example/m.jpg' }],
      },
    ],
  };

  it('leads from an outlet’s face to the account it belongs to', async () => {
    const html = await render(withFace);
    expect(html).toMatch(/href="https:\/\/bsky\.app\/profile\/mediapart\.fr"/);
  });

  it('says the handle in the picture rather than beside it', async () => {
    const html = await render(withFace);
    expect(html).toMatch(/alt="mediapart\.fr"/);
    expect(html).toMatch(/title="mediapart\.fr"/);
    expect(html).not.toMatch(/carrier-name">mediapart\.fr/);
  });
});



