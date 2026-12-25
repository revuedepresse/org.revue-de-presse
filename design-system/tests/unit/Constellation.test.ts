import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('Constellation — media as points, shared topics as links', () => {
  const componentPath = join(root, 'src/components/Constellation.vue');

  const props = {
    figureId: 'year-review-constellation-fr',
    heading: 'Constellation des médias',
    note: 'Chaque média est un point, relié à ceux qui ont couvert les mêmes sujets.',
    years: ['2025', '2026'],
    width: 800,
    height: 520,
    nodes: [
      {
        handle: 'alpha',
        x: 100,
        y: 100,
        r: 20,
        inYear: [true, true],
        appearances: ['200', '100'],
      },
      { handle: 'beta', x: 300, y: 200, r: 8, inYear: [true, false], appearances: ['50', '0'] },
      { handle: 'gamma', x: 500, y: 300, r: 5, inYear: [false, true], appearances: ['0', '1'] },
    ],
    edges: [
      { x1: 100, y1: 100, x2: 300, y2: 200, weight: 0.9, inYear: [true, false] },
      { x1: 100, y1: 100, x2: 500, y2: 300, weight: 0.85, inYear: [false, true] },
    ],
    rowHeading: 'Média',
    valueHeading: 'Présences',
    neighboursHeading: 'Sujets partagés avec',
    rows: [
      { label: 'alpha', value: '200 / 100', neighbours: 'beta, gamma' },
      { label: 'beta', value: '50 / 0', neighbours: 'alpha' },
      { label: 'gamma', value: '0 / 1', neighbours: 'alpha' },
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

  it('renders a circle per medium and a line per link', async () => {
    const html = await render();
    expect((html.match(/rdp-constellation__node/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((html.match(/rdp-constellation__link/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('places every medium at the coordinates it was given', async () => {
    const html = await render();
    expect(html).toContain('cx="100"');
    expect(html).toContain('cy="100"');
    expect(html).toContain('cx="500"');
  });

  it('keeps the drawing out of the accessibility tree', async () => {
    const html = await render();
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
  });

  it('renders the table that carries the same figures', async () => {
    const html = await render();
    expect(html).toContain('<table');
    expect(html).toContain('Sujets partagés avec');
    for (const row of props.rows) expect(html).toContain(row.label);
  });

  it('offers the year as radios, not as a clickable div', async () => {
    const html = await render();
    expect(html).toContain('type="radio"');
    expect(html).toContain('<fieldset');
    expect(html).toContain('2025');
    expect(html).toContain('2026');
  });

  it('marks which year a medium and a link belong to', async () => {
    const html = await render();
    // beta is 2025-only, gamma 2026-only: the markup must distinguish them
    // without relying on colour alone.
    expect(html).toMatch(/data-in-2025="(true|false)"/);
    expect(html).toMatch(/data-in-2026="(true|false)"/);
  });

  it('renders the absent note instead of a plot when a list was not collected', async () => {
    const html = await render({
      nodes: [],
      edges: [],
      rows: [],
      absent: 'Cette liste n’a pas été collectée sur les deux années comparées.',
    });
    expect(html).toContain('pas été collectée');
    expect(html).not.toContain('rdp-constellation__node');
  });

  it('carries a live region on load, so a move can be announced', async () => {
    const html = await render();
    expect(html).toContain('aria-live="polite"');
  });

  it('puts no NaN or undefined in the markup', async () => {
    const html = await render();
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
  });

  it('names the figure for the page to label', async () => {
    const html = await render();
    expect(html).toContain('year-review-constellation-fr');
  });
});
