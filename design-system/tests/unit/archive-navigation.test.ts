import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const components = join(dirname(fileURLToPath(import.meta.url)), '../../src/components');

type Link = { href: string; label: string };

async function render(name: string, props: Record<string, string | Link | Link[]>): Promise<string> {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (await import(/* @vite-ignore */ join(components, name))).default;
  return renderToString(createSSRApp({ render: () => h(component, props) }));
}

const link = (name: string): Link => ({ href: `/${name}`, label: name });

describe('DayNavigation', () => {
  it('links the days around and the month, in the served markup', async () => {
    const html = await render('DayNavigation.vue', {
      previous: link('hier'),
      next: link('demain'),
      archive: link('mois'),
      locale: 'fr-FR',
    });
    for (const name of ['hier', 'demain', 'mois']) expect(html).toContain(`href="/${name}"`);
    expect(html).toContain('aria-label="Autres journées"');
  });

  it('draws no link to a day there is not', async () => {
    const html = await render('DayNavigation.vue', { previous: link('hier'), locale: 'en-US' });
    expect(html.match(/<a /g)).toHaveLength(1);
  });
});

describe('ArchivePage', () => {
  it('links every day it is given, and the months around', async () => {
    const html = await render('ArchivePage.vue', {
      month: 'mai 2026',
      listLabel: 'Coop-médias',
      days: [link('un'), link('deux')],
      previous: link('avril'),
      locale: 'fr-FR',
    });
    expect(html).toContain('Archives : mai 2026');
    expect(html).toContain('Liste : Coop-médias.');
    for (const name of ['un', 'deux', 'avril']) expect(html).toContain(`href="/${name}"`);
  });
});

describe('SitemapPage', () => {
  it('links each month of the archive', async () => {
    expect(await render('SitemapPage.vue', { months: [link('mai')] })).toContain('href="/mai"');
  });
});
