import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('NewsletterPage editions (server-rendered)', () => {
  const componentPath = join(root, 'src/components/NewsletterPage.vue');

  async function render(props: Record<string, unknown> = {}): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const html = await renderToString(createSSRApp({ render: () => h(component, props) }));
    // Only the entities Vue escapes in this page's text, so assertions read as French.
    return html.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }

  // Radio buttons named `edition`, in order, with the checked one marked.
  const radios = (html: string) =>
    [...html.matchAll(/<input[^>]*type="radio"[^>]*>/g)].map((m) => ({
      name: m[0].match(/name="([^"]*)"/)?.[1],
      value: m[0].match(/value="([^"]*)"/)?.[1],
      checked: /\schecked(=|\s|>|\/)/.test(m[0]),
    }));
  const checkedEdition = (html: string) => radios(html).find((r) => r.checked)?.value;
  const heading = (html: string) => html.match(/<h1>([^<]*)<\/h1>/)?.[1];

  it('offers French media, Coop-médias, both in one letter, or both letters, as one `edition` field', async () => {
    const html = await render();
    expect(radios(html).map((r) => [r.name, r.value])).toEqual([
      ['edition', 'fr'],
      ['edition', 'coop-medias'],
      ['edition', 'fr-coop-medias'],
      ['edition', 'both'],
    ]);
    // The two options that both mean "both" have to read differently: it is
    // the only thing telling a reader which one sends one letter and which
    // sends two.
    expect(html).toContain('Les deux listes en une seule lettre');
    expect(html).toContain('Les deux lettres séparément');
    expect(html).toContain('Quelle lettre souhaitez-vous recevoir ?');
    expect(html).toContain('Médias français');
    expect(html).toContain('Coop-médias');
    expect(html).toContain('Les deux');
    // No hidden `edition` left over: the radio choice is the only value posted.
    expect(html).not.toMatch(/type="hidden"[^>]*name="edition"/);
  });

  it('checks both letters by default', async () => {
    const html = await render();
    expect(checkedEdition(html)).toBe('both');
    expect(radios(html).filter((r) => r.checked)).toHaveLength(1);
    expect(html).toContain('Deux lettres par jour, une par sélection.');
  });

  it('keeps the heading and intro whatever the choice, so choosing never shifts the layout', async () => {
    const intro = (html: string) => html.match(/<\/h1>\s*<p>([^<]*)<\/p>/)?.[1];
    const pages = await Promise.all(['fr', 'coop-medias', 'fr-coop-medias', 'both'].map((edition) => render({ edition })));
    expect(new Set(pages.map(heading))).toEqual(new Set(["Les lettres d'information des médias français et de Coop-médias"]));
    expect(new Set(pages.map(intro)).size).toBe(1);
  });

  it('renders every choice\'s details below the options, showing only the chosen one', async () => {
    const html = await render({ edition: 'fr-coop-medias' });
    const details = [...html.matchAll(/<p[^>]*class="rdp-newsletter-page__detail"[^>]*>/g)].map((m) => ({
      edition: m[0].match(/data-edition="([^"]*)"/)?.[1],
      hidden: m[0].match(/aria-hidden="([^"]*)"/)?.[1],
    }));
    expect(details).toEqual([
      { edition: 'fr', hidden: 'true' },
      { edition: 'coop-medias', hidden: 'true' },
      { edition: 'fr-coop-medias', hidden: 'false' },
      { edition: 'both', hidden: 'true' },
    ]);
    expect(html.indexOf('rdp-newsletter-page__details')).toBeGreaterThan(html.indexOf('rdp-newsletter-page__choice'));
    expect(html).toMatch(/data-edition="fr-coop-medias"/);
  });

  it('checks the edition it is opened with', async () => {
    for (const edition of ['fr', 'coop-medias', 'fr-coop-medias', 'both']) {
      expect(checkedEdition(await render({ edition }))).toBe(edition);
    }
    expect(checkedEdition(await render({ edition: 'unknown' }))).toBe('both');
  });

  it('explains the single confirmation, two letters a day and per-letter unsubscribe', async () => {
    const html = await render();
    expect(html).toContain('Confirmez votre adresse e-mail');
    expect(html).toContain('Un seul e-mail de confirmation, même si vous choisissez les deux lettres.');
    expect(html).toContain('Avec les deux lettres, vous en recevez deux par jour.');
    expect(html).toContain('Chaque lettre a son propre lien de désabonnement');
  });

  it('posts every choice to the same endpoint, honeypot included', async () => {
    for (const edition of ['fr', 'coop-medias', 'fr-coop-medias', 'both']) {
      const html = await render({ edition });
      expect(html).toContain('action="https://api.revue-de-presse.org/newsletter/subscribe"');
      expect(html).toContain('name="website"');
    }
  });

  it('offers the French media letter alone, naming no other list, when asked to', async () => {
    const html = await render({ frenchMediaOnly: true });
    expect(heading(html)).toBe("La lettre d'information des médias français");
    expect(radios(html)).toEqual([]);
    expect(html).toMatch(/<input[^>]*type="hidden"[^>]*name="edition"[^>]*value="fr"/);
    expect(html).not.toContain('Coop');
    expect(html).not.toContain('les deux lettres');
    expect(html).toContain('Confirmez votre adresse e-mail');
  });

  it('honours a custom endpoint', async () => {
    const html = await render({ action: 'https://api.example.org/newsletter/subscribe' });
    expect(html).toContain('action="https://api.example.org/newsletter/subscribe"');
  });

  describe('the OpenPGP field', () => {
    const details = (html: string) => html.match(/<details[^>]*class="rdp-newsletter-page__openpgp"[^>]*>[\s\S]*?<\/details>/)?.[0] ?? '';

    it('stays folded behind one word, after the address and its button', async () => {
      const html = await render();
      expect(details(html)).toMatch(/<summary[^>]*>\s*OpenPGP\s*<\/summary>/);
      expect(details(html)).not.toMatch(/<details[^>]*\sopen/);
      expect(html.indexOf('<details')).toBeGreaterThan(html.indexOf('type="submit"'));
      expect(html.indexOf('<details')).toBeLessThan(html.indexOf('</form>'));
    });

    it('posts `openpgp`, optional, labelled and described', async () => {
      const html = details(await render());
      const field = html.match(/<textarea[^>]*>/)?.[0] ?? '';
      expect(field).toContain('name="openpgp"');
      expect(field).not.toMatch(/\srequired/);
      expect(html).toContain(`for="${field.match(/\sid="([^"]*)"/)?.[1]}"`);
      expect(html).toContain(`id="${field.match(/aria-describedby="([^"]*)"/)?.[1]}"`);
      expect(html).toContain('facultatif');
    });

    it('says where a fingerprint is looked up', async () => {
      const html = details(await render());
      expect(html).toContain('keys.openpgp.org');
      expect(html).toContain('Proton');
    });

    it('is there for a page that offers one letter', async () => {
      expect(details(await render({ soleEdition: 'us' }))).toContain('name="openpgp"');
    });
  });
});
