import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRobotsTxt, SITEMAP_URL } from './robots.txt.get';

const lines = (body: string): string[] => body.split('\n');
const forEveryone = (body: string): string => body.slice(body.indexOf('User-agent: *'));
const disallowed = (body: string): string[] =>
  lines(forEveryone(body)).filter((line) => line.startsWith('Disallow: ')).map((line) => line.slice(10));

// The suite runs with the edition flag set (vitest.config.ts); a test about the
// unflagged site clears it and the flag goes back afterwards.
const withFlag = (enabled: boolean) => {
  if (enabled) process.env.NUXT_PUBLIC_US_EDITION_ENABLED = 'true';
  else delete process.env.NUXT_PUBLIC_US_EDITION_ENABLED;
};

afterEach(() => {
  withFlag(true);
  vi.unstubAllEnvs();
});

describe('robots.txt', () => {
  it('closes the site to each refused crawler, and to no other', () => {
    vi.stubEnv('REFUSAL_RULES', '{"crawlers":["ExampleCrawler","ExampleCopier"],"refused":["ExampleScanner"]}');

    expect(renderRobotsTxt(true)).toMatch(
      /^User-agent: ExampleCrawler\nUser-agent: ExampleCopier\nDisallow: \/\n\nUser-agent: \*\n/,
    );
    expect(renderRobotsTxt(true)).not.toContain('ExampleScanner');
  });

  it('closes the site to nobody when the settings name nobody', () => {
    expect(renderRobotsTxt(true)).toMatch(/^User-agent: \*\nAllow: \/\n/);
  });

  it('always names the sitemap', () => {
    for (const enabled of [false, true]) {
      expect(renderRobotsTxt(enabled)).toContain(`Sitemap: ${SITEMAP_URL}`);
    }
  });

  it('closes an unpublished edition and its feed', () => {
    expect(disallowed(renderRobotsTxt(false))).toEqual(['/en-US', '/feed-us.xml']);
  });

  it('opens them once the edition is published', () => {
    expect(disallowed(renderRobotsTxt(true))).toEqual([]);
  });

  it('never closes the site itself', () => {
    for (const enabled of [false, true]) {
      expect(disallowed(renderRobotsTxt(enabled))).not.toContain('');
      expect(disallowed(renderRobotsTxt(enabled))).not.toContain('/');
    }
  });

  it('puts every rule before the blanket Allow', () => {
    // A crawler reading the original convention takes the first matching rule,
    // so an `Allow: /` above a Disallow would answer for every path.
    const body = lines(renderRobotsTxt(false));
    const allow = body.indexOf('Allow: /');

    expect(allow).toBeGreaterThan(-1);
    for (const [at, line] of body.entries()) {
      if (line.startsWith('Disallow: ')) expect(at).toBeLessThan(allow);
    }
  });

  it('reads the flag when the caller names no state', () => {
    withFlag(false);
    expect(disallowed(renderRobotsTxt())).toContain('/en-US');

    withFlag(true);
    expect(disallowed(renderRobotsTxt())).toEqual([]);
  });
});
