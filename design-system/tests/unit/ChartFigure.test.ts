import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { TARGETS } from './_targets';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('ChartFigure (post-Mitosis emit)', () => {
  for (const { name, ext } of TARGETS) {
    it(`emits a ${name} component`, () => {
      expect(existsSync(join(root, `output/${name}/src/components/ChartFigure.${ext}`))).toBe(
        true,
      );
    });
  }
});

describe('ChartFigure — the drawing is decoration, the table is the data', () => {
  const componentPath = join(root, 'output/vue/src/components/ChartFigure.vue');

  const props = {
    figureId: 'top-outlets',
    caption: 'Présences par média',
    rowHeading: 'Média',
    valueHeading: 'Présences',
    bars: [
      { label: 'mediapart.fr', value: 352, x: 0, y: 0, width: 10, height: 50 },
      { label: 'liberation.fr', value: 351, x: 12, y: 1, width: 10, height: 49 },
    ],
    ticks: [
      { label: '0', position: 50 },
      { label: '352', position: 0 },
    ],
    rows: [
      { label: 'mediapart.fr', value: '352' },
      { label: 'liberation.fr', value: '351' },
    ],
    width: 100,
    height: 50,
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
    expect(html).toContain('Présences par média');
  });

  it('hides the drawing from assistive technology, which reads the table instead', async () => {
    const html = await render();
    // A screen reader given a bar chart's geometry learns nothing. The numbers
    // are in the table, so the drawing is explicitly not in the tree twice.
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it('states every value in a table with scoped headers', async () => {
    const html = await render();
    expect(html).toContain('<table');
    expect(html).toMatch(/<th[^>]*scope="col"/);
    expect(html).toMatch(/<th[^>]*scope="row"/);
    expect(html).toContain('mediapart.fr');
    expect(html).toContain('352');
  });

  it('draws one rect per bar, at the coordinates it was given', async () => {
    const html = await render();
    expect(html.match(/class="rdp-chart__bar"/g) ?? []).toHaveLength(2);
    expect(html).toContain('height="50"');
  });

  it('draws one path per line series', async () => {
    const html = await render({ bars: [], series: [{ label: 'x', path: 'M0,0L10,10' }] });
    expect(html).toContain('M0,0L10,10');
  });

  it('scales with its container instead of taking a pixel width', async () => {
    const html = await render();
    // A fixed width would overflow a narrow screen, which is the one place a
    // chart on this site is most likely to be read.
    expect(html).toMatch(/viewBox="0 0 100 50"/);
    expect(html).not.toMatch(/<svg[^>]*width="100"/);
  });

  it('puts no NaN or undefined in the markup', async () => {
    const html = await render();
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('renders the table alone when there is nothing to draw', async () => {
    const html = await render({ bars: [], ticks: [] });
    expect(html).toContain('<table');
    expect(html).not.toContain('<svg');
  });
});

describe('ChartFigure — carries its own styles, no hue-only coding', () => {
  const source = () =>
    readFileSync(join(root, 'output/vue/src/components/ChartFigure.vue'), 'utf8');
  // The build strips each component's <style> into one shared sheet, which is
  // what the app serves, so the CSS assertions below read that sheet.
  const css = () => readFileSync(join(root, 'output/components.css'), 'utf8');

  it('separates bars by a pattern as well as a colour', () => {
    // Colour alone fails anyone who cannot tell these hues apart; RGAA asks
    // for a second signal. SVG shapes are painted with paint servers, so this
    // is an SVG <pattern>, not a CSS gradient, which cannot fill a rect.
    expect(source()).toContain('<pattern');
  });

  it('keeps the long table off the first paint budget', () => {
    expect(css()).toContain('content-visibility');
    expect(css()).toContain('contain-intrinsic-size');
  });

  it('stays legible in forced colours, where the hatch loses its paint', () => {
    expect(css()).toContain('forced-colors');
  });
});
