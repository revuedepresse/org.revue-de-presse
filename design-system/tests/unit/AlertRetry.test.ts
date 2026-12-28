import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const componentPath = join(root, 'src/components/Alert.vue');

async function render(props: Record<string, unknown>): Promise<string> {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (await import(/* @vite-ignore */ componentPath)).default;

  return renderToString(createSSRApp({ render: () => h(component, props) }));
}

// A day that could not be read tells the reader to try again in a moment and
// then offers nothing to try with, so the page stays as it is until they
// reload by hand. The alert carries the control that sentence promises.
describe('an alert that asks the reader to try again gives them the means', () => {
  it('draws no control where none was offered', async () => {
    const html = await render({ messageKey: 'alert.empty.no-content-for-date' });

    expect(html).not.toContain('<button');
  });

  it('draws the control, named, where one is offered', async () => {
    const html = await render({ messageKey: 'alert.empty.could-not-read', retryKey: 'alert.retry' });

    expect(html).toMatch(/<button[^>]*type="button"/);
    expect(html).toContain('Réessayer');
    expect(html).toContain('data-test="retry"');
  });

  it('keeps saying what went wrong beside the control', async () => {
    const html = await render({ messageKey: 'alert.empty.could-not-read', retryKey: 'alert.retry' });

    expect(html).toContain('Les publications de cette journée');
    expect(html).toContain('pas pu être chargées');
  });
});
