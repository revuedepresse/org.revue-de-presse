import { styleSheet } from './_styles';
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentPath = join(__dirname, '../..', 'src/components/OfflineNotice.vue');

const render = async (props: Record<string, unknown> = {}): Promise<string> => {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (await import(/* @vite-ignore */ componentPath)).default;

  return renderToString(createSSRApp({ render: () => h(component, props) }));
};

describe('OfflineNotice', () => {
  it('announces itself to a screen reader without stealing focus', async () => {
    const html = await render({});

    expect(html).toContain('role="status"');
  });

  it('says the network is gone', async () => {
    expect(await render({})).toContain('Hors connexion');
  });

  it('says when the ranking on screen was downloaded', async () => {
    const html = await render({ at: new Date('2026-12-25T21:05:00Z'), locale: 'fr-FR' });

    expect(html).toMatch(/Classement téléchargé à \d{2}[:h]\d{2}/);
  });

  it('still reads sensibly when that time is unknown', async () => {
    const html = await render({ at: null });

    expect(html).toContain('déjà été téléchargé');
    expect(html).not.toContain('{time}');
  });

  it('carries an icon that adds nothing for a screen reader to read', async () => {
    const html = await render({});

    expect(html).toContain('rdp-offline-icon');
    expect(html).toContain('aria-hidden="true"');
  });
});

describe('the notice as it is painted', () => {
  it('paints its text on a ground it can be read against', async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const { join, dirname } = await import('node:path');

    const here = dirname(fileURLToPath(import.meta.url));
    const read = (p: string) => readFileSync(join(here, '../..', p), 'utf8');
    const tokens = read('src/tokens/tokens.css');
    const rule = /\.rdp-offline-notice\s*\{([^}]*)\}/.exec(styleSheet())?.[1];

    const declared = (property: string) =>
      new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;]+);`).exec(rule ?? '')?.[1]?.trim();

    const resolve = (value: string): string => {
      const name = /^var\((--[a-z0-9-]+)\)$/i.exec(value)?.[1];
      if (!name) return value;
      const declaredValue = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(tokens)?.[1]?.trim();

      return declaredValue ? resolve(declaredValue) : value;
    };

    const luminance = (hex: string) => {
      const short = hex.replace('#', '');
      const h = short.length === 3 ? short.replace(/./g, (c) => c + c) : short;
      const parts = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
      const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

      return 0.2126 * channel(parts[0]!) + 0.7152 * channel(parts[1]!) + 0.0722 * channel(parts[2]!);
    };

    const ground = resolve(declared('background') ?? '');
    const ink = resolve(declared('color') ?? '');

    expect(ground).toMatch(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
    expect(ink).toMatch(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);

    const [light, dark] = [luminance(ground), luminance(ink)].sort((a, b) => b - a);
    expect((light! + 0.05) / (dark! + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
