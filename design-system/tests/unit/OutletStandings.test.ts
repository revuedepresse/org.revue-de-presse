import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { TARGETS } from './_targets';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

describe('OutletStandings (post-Mitosis emit)', () => {
  for (const { name, ext } of TARGETS) {
    it(`emits a ${name} component`, () => {
      expect(existsSync(join(root, `output/${name}/src/components/OutletStandings.${ext}`))).toBe(
        true,
      );
    });
  }
});

describe('OutletStandings — named bars, then the whole ranking', () => {
  const componentPath = join(root, 'output/vue/src/components/OutletStandings.vue');

  const props = {
    figureId: 'standings-2026-fr',
    caption: 'Présences dans le palmarès quotidien, 2026',
    note: 'Les 12 premiers, puis le classement complet.',
    rowHeading: 'Média',
    valueHeading: 'Présences',
    trendHeading: 'Par mois',
    sparkWidth: 60,
    sparkHeight: 12,
    meters: [
      { label: 'mediapart.fr', value: '358', share: 1 },
      { label: 'liberation.fr', value: '357', share: 0.997 },
    ],
    rows: [
      {
        label: 'mediapart.fr',
        value: '358',
        share: 1,
        trendPath: 'M0,1L30,0L60,2',
        trendLabel: 'de 24 à 31 présences par mois',
      },
      {
        label: 'numerama.com',
        value: '2',
        share: 0.0056,
        trendPath: 'M0,12L60,12',
        trendLabel: '0 présence par mois',
      },
    ],
  };

  async function render(overrides: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(createSSRApp({ render: () => h(component, { ...props, ...overrides }) }));
  }

  it('prints the name and the figure of every ranked outlet', async () => {
    // The chart this replaces drew twelve unlabelled bars: you could not tell
    // which outlet any of them was, nor what it counted.
    const html = await render();

    expect(html).toContain('mediapart.fr');
    expect(html).toContain('358');
    expect(html).toContain('liberation.fr');
    expect(html).toContain('357');
  });

  it('sizes each bar from its share, as a percentage', async () => {
    const html = await render();

    expect(html).toContain('99.7%');
    expect(html).toContain('100%');
  });

  it('gives every table row its sparkline', async () => {
    const html = await render();

    expect(html).toContain('M0,1L30,0L60,2');
    expect(html).toContain('M0,12L60,12');
  });

  it('keeps the sparkline out of the accessibility tree and its meaning in', async () => {
    const html = await render();

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('de 24 à 31 présences par mois');
  });

  it('tables every outlet, not only the ranked ones', async () => {
    const html = await render();

    expect(html).toContain('numerama.com');
  });

  it('states the scale the sparklines share', async () => {
    const html = await render();

    expect(html).toContain('Les 12 premiers, puis le classement complet.');
  });

  it('puts no NaN or undefined in the markup', async () => {
    expect(await render()).not.toMatch(/NaN|undefined|Infinity/);
  });
});
