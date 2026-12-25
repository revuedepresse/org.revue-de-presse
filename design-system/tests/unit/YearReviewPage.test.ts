import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { TARGETS } from './_targets';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('YearReviewPage (post-Mitosis emit)', () => {
  for (const { name, ext } of TARGETS) {
    it(`emits a ${name} component`, () => {
      expect(
        existsSync(join(root, `output/${name}/src/components/YearReviewPage.${ext}`)),
      ).toBe(true);
    });
  }
});

const props = {
  year: 2026,
  listLabel: 'Médias français',
  intro: 'Les médias les plus relayés sur Bluesky en 2026.',
  coverage: [
    { label: 'Journées de collecte', value: '352' },
    { label: 'Journées incomplètes', value: '0' },
  ],
  charts: [
    {
      figureId: 'top-outlets',
      caption: 'Présences par média',
      rowHeading: 'Média',
      valueHeading: 'Présences',
      width: 100,
      height: 50,
      bars: [{ label: 'mediapart.fr', value: '352', x: 0, y: 0, width: 10, height: 50 }],
      ticks: [{ label: '0', position: 50 }],
      rows: [{ label: 'mediapart.fr', value: '352' }],
    },
  ],
  standings: {
    figureId: 'standings-2026-fr',
    caption: 'Présences dans le palmarès quotidien, 2026',
    note: 'Les 12 premiers, puis le classement complet.',
    rowHeading: 'Média',
    valueHeading: 'Présences',
    trendHeading: 'Par mois',
    sparkWidth: 60,
    sparkHeight: 12,
    meters: [{ label: 'mediapart.fr', value: '358', share: 1 }],
    rows: [
      {
        label: 'mediapart.fr',
        value: '358',
        share: 1,
        trendPath: 'M0,1L60,2',
        trendLabel: 'de 24 à 31 présences par mois',
      },
    ],
  },
  grid: {
    heading: 'Comparaison 2025 – 2026',
    note: 'Période commune : 290 journées de part et d’autre.',
    spines: [{ label: '2025' }, { label: '2026' }],
    rowHeading: 'Média',
    valueHeading: 'Rang',
    cells: [
      {
        figureId: 'grid-fr-end-of-day',
        title: 'Médias français — Fin de journée',
        collected: true,
        current: true,
        churn: '0 entrée, 0 sortie, mouvement moyen de 0,0 rang',
        width: 100,
        height: 50,
        slopes: [{ label: 'mediapart.fr', direction: 'flat', x1: 0, y1: 0, x2: 100, y2: 0 }],
        marks: [],
        movers: [],
        rows: [{ label: 'mediapart.fr', value: '1 → 1' }],
      },
      {
        figureId: 'grid-fr-first-sighting',
        title: 'Médias français — Première mesure',
        collected: false,
        current: false,
        note: 'Non collecté sur cette liste',
        width: 100,
        height: 50,
        slopes: [],
        marks: [],
        movers: [],
        rows: [],
      },
    ],
  },
};

async function renderPage(overrides: Record<string, unknown> = {}): Promise<string> {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (
    await import(/* @vite-ignore */ join(root, 'output/vue/src/components/YearReviewPage.vue'))
  ).default;
  return renderToString(createSSRApp({ render: () => h(component, { ...props, ...overrides }) }));
}

describe('YearReviewPage', () => {
  it('names the year and the list it reviews, as the page heading', async () => {
    const html = await renderPage();
    expect(html).toMatch(/<h1[^>]*>[^<]*2026/);
    expect(html).toContain('Médias français');
  });

  it('states the collected-day count where the reader meets the numbers', async () => {
    // A year of 352 collected days is not a year of 365. Reporting the count
    // beside the totals is what keeps "most present outlet" honest.
    expect(await renderPage()).toContain('352');
  });

  it('renders each chart as a figure with its own table', async () => {
    const html = await renderPage();
    expect(html).toContain('<figure');
    expect(html).toContain('<table');
    expect(html).toContain('Présences par média');
  });

  it('ranks the outlets by name and figure, not as unlabelled bars', async () => {
    const html = await renderPage();

    expect(html).toContain('mediapart.fr');
    expect(html).toContain('358');
    expect(html).toContain('rdp-standings__meter');
  });

  it('puts the comparison above the clock, not at the foot of the page', async () => {
    // The grid is the page's cross-cut; it sat below a 36-row table and two
    // more figures, about seven thousand pixels down.
    const html = await renderPage();

    const grid = html.indexOf('rdp-slopegraph-grid');
    const remainingFigures = html.indexOf('rdp-year-review__rhythm');
    expect(grid).toBeGreaterThan(-1);
    expect(remainingFigures).toBeGreaterThan(-1);
    expect(grid).toBeLessThan(remainingFigures);
  });

  it('renders the comparison grid when there is one', async () => {
    const html = await renderPage();
    expect(html).toContain('Comparaison 2025');
    expect(html).toContain('1 → 1');
  });

  it('shows every cell of the grid, the uncollected one included', async () => {
    // The grid is the page's answer to "does this depend on the list or on
    // the ranking", so a page that drew only its own cell would not have one.
    const html = await renderPage();
    expect(html).toContain('Médias français — Fin de journée');
    expect(html).toContain('Non collecté sur cette liste');
  });

  it('marks the grid cell the page is itself showing', async () => {
    expect(await renderPage()).toContain('aria-current="true"');
  });

  it('omits the grid section entirely when there is none', async () => {
    const html = await renderPage({ grid: undefined });
    expect(html).not.toContain('Comparaison');
    // Not merely hidden: an empty section left in the tree is still read out.
    expect(html).not.toContain('rdp-slopegraph-grid');
  });

  it('puts no NaN or undefined in the markup', async () => {
    expect(await renderPage()).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('nests its headings without skipping a level', async () => {
    const html = await renderPage();
    const levels = [...html.matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
    expect(levels[0]).toBe(1);
    levels.forEach((level, i) => {
      if (i > 0) expect(level - Math.min(...levels.slice(0, i))).toBeLessThanOrEqual(1);
    });
  });
});

describe('YearReviewPage — the constellation', () => {
  const componentPath = join(root, 'src/components/YearReviewPage.vue');

  const constellation = {
    figureId: 'year-review-constellation-fr',
    heading: 'Constellation des médias',
    note: 'Chaque média est un point.',
    years: ['2025', '2026'],
    width: 800,
    height: 520,
    nodes: [
      { handle: 'alpha', x: 10, y: 10, r: 9, inYear: [true, true], appearances: ['9', '9'] },
    ],
    edges: [],
    rowHeading: 'Média',
    valueHeading: 'Présences',
    neighboursHeading: 'Sujets partagés avec',
    rows: [{ label: 'alpha', value: '9 / 9', neighbours: 'aucun' }],
  };

  async function render(overrides: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(
      createSSRApp({ render: () => h(component, { ...props, ...overrides }) }),
    );
  }

  it('renders the constellation above the comparison grid', async () => {
    const html = await render({ constellation });
    expect(html).toContain('rdp-constellation');
    expect(html.indexOf('rdp-constellation')).toBeLessThan(html.indexOf('rdp-slopegraph-grid'));
  });

  it('renders the page unchanged when there is no constellation', async () => {
    const html = await render();
    expect(html).not.toContain('rdp-constellation');
    expect(html).toContain('rdp-slopegraph-grid');
  });
});
