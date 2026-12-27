import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('BannerAbout newsletter invitation', () => {
  const vue = () => readFileSync(join(root, 'src/components/BannerAbout.vue'), 'utf8');

  it('links to the newsletter page right after the Google Play badge', () => {
    const src = vue();
    const badge = src.indexOf('rdp-banner-about__play-store-badge');
    const invite = src.indexOf('rdp-banner-about__newsletter-link');
    expect(badge).toBeGreaterThan(-1);
    expect(invite).toBeGreaterThan(badge);
    expect(src).toContain("'/fr-FR/lettre-quotidienne'");
    expect(src).toContain('footer.newsletter.label');
  });
});

describe('BannerAbout newsletter invitation (server-rendered)', () => {
  const componentPath = join(root, 'src/components/BannerAbout.vue');

  async function render(props: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(createSSRApp({ render: () => h(component, props) }));
  }

  it('shows the invitation with showNewsletter=true', async () => {
    const html = await render({ showNewsletter: true });
    expect(html).toContain('rdp-banner-about__newsletter-link');
    expect(html).toContain('href="/fr-FR/lettre-quotidienne"');
    expect(html).toContain('rdp-banner-about__play-store-badge');
  });

  it('leaves no trace of the newsletter otherwise, keeping the Google Play badge', async () => {
    for (const html of [await render(), await render({ showNewsletter: false })]) {
      expect(html).not.toContain('rdp-banner-about__newsletter');
      expect(html).not.toContain('lettre-quotidienne');
      expect(html).toContain('rdp-banner-about__play-store-badge');
    }
  });
});
