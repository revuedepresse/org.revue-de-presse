import { afterEach, describe, expect, it } from 'vitest';
import { PUBLISHER_LISTS } from '../../utils/publisher-lists';
import { markdownPathFor } from '../../utils/addresses';
import { renderLlmsTxt } from './llms.txt.get';

// The suite runs with the edition flag set (vitest.config.ts); a test about the
// unflagged site clears it and the flag goes back afterwards.
const withFlag = (enabled: boolean) => {
  if (enabled) process.env.NUXT_PUBLIC_US_EDITION_ENABLED = 'true';
  else delete process.env.NUXT_PUBLIC_US_EDITION_ENABLED;
};

afterEach(() => withFlag(true));

describe('what llms.txt hands a crawler', () => {
  const day = '2026-12-26';

  it('names no address of an edition the site has not published', () => {
    withFlag(false);
    const body = renderLlmsTxt(day);

    expect(body).not.toContain('/en-US');
    expect(body).not.toContain('US media');
    expect(body).not.toContain('/feed-us.xml');
  });

  it('keeps the French addresses unprefixed until the edition work is live', () => {
    withFlag(false);
    const body = renderLlmsTxt(day);

    expect(body).not.toContain('/fr-FR');
    expect(body).toContain('](/sources)');
    expect(body).toContain('](/mentions-legales)');
  });

  it('names the US edition once it is published', () => {
    withFlag(true);
    const body = renderLlmsTxt(day);

    expect(body).toContain('## US media');
    expect(body).toContain('/feed-us.xml');
    expect(body).toContain(`/en-US/${day}/`);
  });

  it('moves the French addresses with the edition it publishes', () => {
    withFlag(true);
    const body = renderLlmsTxt(day);

    expect(body).toContain('](/fr-FR/sources)');
    expect(body).toContain('](/fr-FR/mentions-legales)');
    expect(body).toContain("](/fr-FR/conditions-utilisation)");
  });

  // Every address it advertises must be one the site answers at, not one the
  // prefix gate sends elsewhere.
  it('advertises no address that redirects', () => {
    for (const enabled of [false, true]) {
      withFlag(enabled);
      const prefixed = /\]\(\/fr-FR\//.test(renderLlmsTxt(day));
      expect(prefixed).toBe(enabled);
    }
  });
});

describe('the address grammar llms.txt publishes', () => {
  it('names every list by the slug its path uses', () => {
    expect(PUBLISHER_LISTS.filter((l) => l.slug !== '').map((l) => l.slug)).toEqual([
      'medias-societaires-coop-medias',
      'presse-francaise-et-medias-societaires-coop-medias',
    ]);
  });

  it('describes addresses the builder actually emits', () => {
    for (const list of PUBLISHER_LISTS) {
      const path = markdownPathFor({ day: '2025-03-04', list: list.id });
      expect(path.endsWith('.md')).toBe(true);
      if (list.slug !== '') expect(path).toContain(`/${list.slug}.md`);
    }
  });
});

// One file serves both editions, and a crawler reads the section it is given.
// The US edition was folded into the French document: its two Markdown
// digests were offered as "le classement de la veille", its feed as "Flux
// RSS", and the address grammar at the bottom described the French edition's
// addresses only, so the English archive was named nowhere.
describe('the language each edition is described in', () => {
  const day = '2026-12-26';

  const usSection = (body: string): string => {
    const start = body.indexOf('## US media');
    expect(start, 'no US section').toBeGreaterThan(-1);
    const rest = body.slice(start + 1);
    const end = rest.indexOf('\n## ');

    return end === -1 ? rest : rest.slice(0, end);
  };

  it('describes the US edition in English', () => {
    withFlag(true);
    const section = usSection(renderLlmsTxt(day));

    expect(section).not.toMatch(/classement de la veille/);
    expect(section).not.toMatch(/Flux RSS/);
    expect(section).not.toMatch(/Fin de journée|Première mesure/);
  });

  it('names the English rankings in the English section', () => {
    withFlag(true);
    const section = usSection(renderLlmsTxt(day));

    expect(section).toContain('End of day');
    expect(section).toContain('First measure');
  });

  it('publishes the US address grammar, not only the French one', () => {
    withFlag(true);
    const body = renderLlmsTxt(day);

    expect(body).toContain('/en-US/{YYYY-MM-DD}/news-of-{date-in-english}');
    expect(body).toContain('/fr-FR/{AAAA-MM-JJ}/actualites-du-{date-en-francais}');
  });

  it('sends a US reader to the US edition\u2019s own pages', () => {
    withFlag(true);
    const body = renderLlmsTxt(day);

    expect(body).toContain('](/en-US/sources)');
    expect(body).toContain('](/en-US/legal-notice)');
    expect(body).toContain('](/en-US/terms-of-use)');
  });

  it('counts the US edition in the summary a crawler reads first', () => {
    withFlag(true);
    expect(renderLlmsTxt(day)).toContain('Daily top 10 of French and US press publications');
    withFlag(false);
    expect(renderLlmsTxt(day)).toContain('Daily top 10 of French press publications');
  });

  it('says nothing in English while the edition is unpublished', () => {
    withFlag(false);
    const body = renderLlmsTxt(day);

    expect(body).not.toContain('/en-US');
    expect(body).not.toContain('Markdown digest');
  });
});

// The US edition describes itself in English, in sections of its own: the top
// ten, the archives, the sources, the legal pages. Its retrospective was the
// one thing left under the French heading, named in French.
describe('the retrospective each edition publishes', () => {
  const day = '2026-12-26';

  it('gives the US edition a retrospective of its own, in English', () => {
    withFlag(true);
    const body = renderLlmsTxt(day);

    expect(body).toContain('## US media — year in review');
    expect(body).toContain('/en-US/year-in-review-2026.md');
    expect(body).toContain('/en-US/year-in-review-2025.md');
  });

  it('stops filing the US retrospective under the French heading', () => {
    withFlag(true);
    const french = renderLlmsTxt(day).split('## US media')[0] ?? '';

    expect(french).toContain('## Revue de l’année');
    expect(french).not.toContain('/en-US/year-in-review');
    expect(french).not.toContain('L’année 2026 — US media');
  });

  it('names no US retrospective while the edition is unpublished', () => {
    withFlag(false);
    const body = renderLlmsTxt(day);

    expect(body).not.toContain('year in review');
    expect(body).not.toContain('/en-US/year-in-review');
  });

  // The views the sitemap advertises are reachable only through the address
  // grammar: an agent reading this file otherwise knows the year and nothing
  // inside it.
  it('publishes the grammar of the retrospective’s own views', () => {
    withFlag(true);
    const body = renderLlmsTxt(day);

    expect(body).toContain('/fr-FR/revue-de-l-annee-{AAAA}[/{liste}]/{carte|sujets}');
    expect(body).toContain('/chronologie/semaine/{AAAA-MM-JJ}');
    expect(body).toContain('/en-US/year-in-review-{YYYY}/{map|topics}');
    expect(body).toContain('/timeline/month/{YYYY-MM}');
    expect(body).toContain('/keyword/{keyword}');
    expect(body).not.toMatch(/[?&](?:onglet|par|semaine|sujet|presse|detenteur)=/);
  });

  it('gives an example of a view that opens, for each edition', () => {
    withFlag(true);
    const examples = [...renderLlmsTxt(day).matchAll(/Exemple : (\S+)|Example: (\S+)/g)].map(
      (found) => new URL(found[1] ?? found[2] ?? '').pathname,
    );

    expect(examples).toEqual([
      '/fr-FR/revue-de-l-annee-2026/sujets/mot-clef/tribunal',
      '/en-US/year-in-review-2026/topics/keyword/court',
    ]);
  });

  it('publishes no such grammar while the views are not advertised', () => {
    withFlag(false);
    expect(renderLlmsTxt(day)).not.toContain('/{carte|sujets}');
  });
});
