// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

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

describe('Constellation — media as points, shared topics as links', () => {
  const componentPath = join(root, 'src/components/Constellation.vue');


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

describe('Constellation — holding a medium', () => {
  const componentPath = join(root, 'src/components/Constellation.vue');

  async function mount() {
    const { mount } = await import('@vue/test-utils');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return mount(component, { props });
  }

  it('offers a single-pointer alternative to the drag, in the table', async () => {
    // RGAA 13.13: a drag must not be the only way, and the alternative has to
    // be usable with one pointer rather than only with a keyboard. The SVG is
    // aria-hidden, so the alternative cannot live on a node.
    const wrapper = await mount();
    const controls = wrapper.findAll('.rdp-constellation__row-focus');
    expect(controls.length).toBe(props.rows.length);
    expect(controls[0]?.attributes('type')).toBe('button');
  });

  it('highlights a medium when its row control is pressed', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-constellation__row-focus')[1]?.trigger('click');
    expect(wrapper.find('[data-handle="beta"]').attributes('data-held')).toBe('true');
  });

  it('announces the medium it highlighted, by name and not by coordinates', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-constellation__row-focus')[1]?.trigger('click');
    const status = wrapper.find('.rdp-constellation__status').text();
    expect(status).toContain('beta');
    expect(status).not.toMatch(/\d+\s*,\s*\d+/);
  });

  it('moves nothing until a pointer goes down', async () => {
    const wrapper = await mount();
    const node = wrapper.find('[data-handle="alpha"]');
    expect(node.attributes('cx')).toBe('100');
    await wrapper.find('.rdp-constellation__plot').trigger('pointermove', { clientX: 400 });
    expect(wrapper.find('[data-handle="alpha"]').attributes('cx')).toBe('100');
  });

  it('ignores a secondary pointer button', async () => {
    const wrapper = await mount();
    await wrapper
      .find('[data-handle="alpha"]')
      .trigger('pointerdown', { button: 2, pointerId: 1, clientX: 100, clientY: 100 });
    expect(wrapper.find('[data-handle="alpha"]').attributes('data-held')).not.toBe('true');
  });

  it('returns a medium to its stored position when released', async () => {
    const wrapper = await mount();
    const node = wrapper.find('[data-handle="alpha"]');
    await node.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    expect(wrapper.find('[data-handle="alpha"]').attributes('data-held')).toBe('true');
    await node.trigger('lostpointercapture', { pointerId: 1 });
    expect(wrapper.find('[data-handle="alpha"]').attributes('data-held')).not.toBe('true');
    expect(wrapper.find('[data-handle="alpha"]').attributes('cx')).toBe('100');
  });
});

describe('Constellation — motion', () => {
  it('opts into motion rather than declaring it and cancelling it', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(join(root, 'src/styles/components.css'), 'utf-8');
    const block = css.slice(css.indexOf('.rdp-constellation'));
    expect(block).toContain('prefers-reduced-motion: no-preference');
    // Declaring a transition and killing it with `transition: none` under
    // `reduce` leaves the animation on by default, which is the failure the
    // opt-in form exists to prevent.
    expect(block).not.toContain('prefers-reduced-motion: reduce');
  });

  it('cannot push itself wider than the column it sits in', async () => {
    // Measured at 320px: the neighbours column is a comma-separated list of
    // handles, and without these three rules it stretched the figure to 395px
    // inside a 320px viewport, taking the drawing with it.
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(join(root, 'src/styles/components.css'), 'utf-8');
    const block = css.slice(css.indexOf('.rdp-constellation {'));
    expect(block).toContain('table-layout: fixed');
    expect(block).toContain('overflow-wrap: anywhere');
    expect(block).toContain('min-inline-size: 0');
  });

  it('suppresses touch scrolling and text selection on a draggable node', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(join(root, 'src/styles/components.css'), 'utf-8');
    const block = css.slice(css.indexOf('.rdp-constellation__node[data-handle]'));
    expect(block).toContain('touch-action: none');
    // Safari still needs the prefixed form, and it must come first.
    expect(block.indexOf('-webkit-user-select')).toBeLessThan(block.indexOf('\n  user-select'));
  });
});
