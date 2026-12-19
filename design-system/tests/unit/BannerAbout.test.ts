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
    expect(src).toContain("'/lettre-quotidienne'");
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
    expect(html).toContain('href="/lettre-quotidienne"');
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

describe('BannerAbout reaches the year review', () => {
  const componentPath = join(root, 'output/vue/src/components/BannerAbout.vue');

  async function render(props: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return renderToString(createSSRApp({ render: () => h(component, props) }));
  }

  // This banner is the site's one footer nav: the desktop layout reaches it
  // through the sidebar and the mobile layout renders it directly. A link
  // here is therefore a link from every page, in both layouts — and a page
  // with no link to it is unreachable however accessible the page itself is.
  it('links to the review when the app supplies one', async () => {
    const html = await render({
      yearReviewHref: '/revue-de-l-annee-2026',
      yearReviewLabel: "Revue de l'année 2026",
    });
    expect(html).toContain('href="/revue-de-l-annee-2026"');
    // SSR escapes the apostrophe, as it must; decode before comparing so the
    // assertion is about the label and not about entity spelling.
    const text = html.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    expect(text).toContain("Revue de l'année 2026");
  });

  it('omits the link rather than guessing a year', async () => {
    // A hard-coded year would outlive the review it points at and 404 in
    // January; the registry is the only thing that knows which years exist.
    expect(await render()).not.toContain('revue-de-l-annee');
  });
});
