import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { TARGETS } from './_targets';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('SitemapPage (post-Mitosis emit)', () => {
  for (const { name, ext } of TARGETS) {
    it(`emits a ${name} component`, () => {
      expect(
        existsSync(join(root, `output/${name}/src/components/SitemapPage.${ext}`)),
      ).toBe(true);
    });
  }
});

describe('SitemapPage lists the year review', () => {
  const componentPath = join(root, 'output/vue/src/components/SitemapPage.vue');

  async function render(props: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(createSSRApp({ render: () => h(component, props) }));
  }

  it('lists every year and list it is given', async () => {
    const html = await render({
      yearReviews: [
        { href: '/revue-de-l-annee-2026', label: "2026 — Médias français" },
        { href: '/revue-de-l-annee-2025?liste=coop-medias', label: '2025 — Coop-médias' },
      ],
    });
    expect(html).toContain('href="/revue-de-l-annee-2026"');
    expect(html).toContain('2025 — Coop-médias');
  });

  it('omits the section when there is no review to list', async () => {
    expect(await render()).not.toContain('revue-de-l-annee');
  });
});
