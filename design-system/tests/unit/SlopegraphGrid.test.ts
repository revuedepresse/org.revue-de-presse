import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { TARGETS } from './_targets';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('SlopegraphGrid (post-Mitosis emit)', () => {
  for (const { name, ext } of TARGETS) {
    it(`emits a ${name} component`, () => {
      expect(
        existsSync(join(root, `output/${name}/src/components/SlopegraphGrid.${ext}`)),
      ).toBe(true);
    });
  }
});

describe('SlopegraphGrid — one cell per list and ranking', () => {
  const componentPath = join(root, 'output/vue/src/components/SlopegraphGrid.vue');

  const collected = {
    figureId: 'grid-fr-end-of-day',
    title: 'Médias français — Fin de journée',
    collected: true,
    current: true,
    churn: '2 entrées, 1 sortie, mouvement moyen de 1,5 rang',
    window: '303 journées en 2025, 355 en 2026',
    width: 100,
    height: 50,
    slopes: [
      { label: 'a', direction: 'fell', x1: 0, y1: 0, x2: 100, y2: 25 },
      { label: 'b', direction: 'climbed', x1: 0, y1: 25, x2: 100, y2: 0 },
      { label: 'c', direction: 'flat', x1: 0, y1: 50, x2: 100, y2: 50 },
    ],
    marks: [{ label: 'd', status: 'entered', x: 100, y: 50 }],
    movers: [
      { label: 'b', movement: '+1', direction: 'climbed' },
      { label: 'a', movement: '−1', direction: 'fell' },
    ],
    rows: [
      { label: 'a', value: '1 → 2' },
      { label: 'b', value: '2 → 1' },
    ],
  };

  const empty = {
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
  };

  const props = {
    heading: 'Comparaison 2025 – 2026',
    note: 'Les deux années sont comparées sur la période que toutes deux couvrent.',
    spines: [{ label: '2025' }, { label: '2026' }],
    cells: [collected, empty],
    rowHeading: 'Média',
    valueHeading: 'Rang',
  };

  async function render(overrides: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(
      createSSRApp({ render: () => h(component, { ...props, ...overrides }) }),
    );
  }

  it('renders one figure per cell', async () => {
    const html = await render();

    expect(html).toContain('Médias français — Fin de journée');
    expect(html).toContain('Médias français — Première mesure');
    expect([...html.matchAll(/<figure/g)]).toHaveLength(2);
  });

  it('draws each slope as a line that carries its direction', async () => {
    // The direction is an attribute, not a colour: the stylesheet colours by
    // it, forced-colors overrides it, and a reader who cannot see the hue
    // still has the table and the mover labels.
    const html = await render();

    expect(html).toContain('data-direction="fell"');
    expect(html).toContain('data-direction="climbed"');
    expect(html).toContain('data-direction="flat"');
  });

  it('draws an outlet that entered as a mark rather than a line', async () => {
    const html = await render();

    expect(html).toContain('data-status="entered"');
    // Three slopes for the three outlets present in both years, and one
    // circle for the one that entered — never a fourth line to a rank it
    // never held. The two spines are lines too, hence the class.
    expect([...html.matchAll(/class="rdp-slopegraph__slope"/g)]).toHaveLength(3);
    expect([...html.matchAll(/class="rdp-slopegraph__mark"/g)]).toHaveLength(1);
  });

  it('keeps the drawing out of the accessibility tree and the table in it', async () => {
    const html = await render();

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('1 → 2');
    expect(html).not.toContain('display: none');
  });

  it('names the years on both spines', async () => {
    const html = await render();

    expect(html).toContain('2025');
    expect(html).toContain('2026');
  });

  it('names the movers in text, outside the drawing', async () => {
    // Inside an aria-hidden SVG scaled by a viewBox, a text label would be
    // both unreadable to assistive technology and the wrong size.
    const html = await render();

    expect(html).toContain('+1');
    expect(html).toContain('−1');
  });

  it('gives each mover an arrow, so the sign is not carried by colour alone', async () => {
    const html = await render();

    expect(html).toContain('↑');
    expect(html).toContain('↓');
  });

  it('keeps every table row reachable rather than behind a disclosure', async () => {
    // Capped at a screenful and scrolled: a closed <details> drops its rows
    // out of the accessibility tree and out of in-page find.
    const html = await render();

    expect(html).toContain('rdp-slopegraph__table-scroll');
    expect(html).not.toContain('<details');
  });

  it('states the churn figure for each collected cell', async () => {
    const html = await render();

    expect(html).toContain('2 entrées, 1 sortie, mouvement moyen de 1,5 rang');
  });

  it('states each cell´s own day counts, since the lists do not share them', async () => {
    const html = await render();

    expect(html).toContain('303 journées en 2025, 355 en 2026');
  });

  it('says why an uncollected cell is empty and draws nothing in it', async () => {
    const html = await render();

    expect(html).toContain('Non collecté sur cette liste');
    expect([...html.matchAll(/<svg/g)]).toHaveLength(1);
  });

  it('marks the cell the page is itself about', async () => {
    const html = await render();

    expect(html).toContain('aria-current="true"');
  });
});
