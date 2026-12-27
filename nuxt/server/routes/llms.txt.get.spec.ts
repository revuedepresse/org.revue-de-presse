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
