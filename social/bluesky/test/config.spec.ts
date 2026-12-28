import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { loadConfig, ConfigError } from '../src/config.ts';

const BASE_ENV: Record<string, string> = {
  BLUESKY_HANDLE: 'revue-de-presse.org',
  BLUESKY_CLIENT_METADATA_URL: 'https://revue-de-presse.org/bluesky-client-metadata.json',
  BLUESKY_REDIRECT_URI: 'http://127.0.0.1:8080/callback',
  API_BASE_URL: 'https://api.revue-de-presse.org',
  API_CLIENT_SECRET: 'sek',
};

const FILE_ENV = {
  ...BASE_ENV,
  BLUESKY_SESSION_FILE: './.bluesky-session.json',
  BLUESKY_STATE_FILE: './.bluesky-state.json',
};

let saved: NodeJS.ProcessEnv;

beforeEach(() => {
  saved = { ...process.env };
  for (const k of Object.keys(process.env)) {
    if (k.startsWith('BLUESKY_') || k.startsWith('API_') || k.startsWith('POST_FOOTER_URL') || k.startsWith('POST_HASHTAG') || k.startsWith('NEWSLETTER_URL') || k === 'TZ' || k === 'LOG_LEVEL') {
      delete process.env[k];
    }
  }
});
afterEach(() => { process.env = saved; });

describe('loadConfig', () => {
  it('reports every missing required key in file mode', () => {
    expect(() => loadConfig()).toThrow(ConfigError);
    try { loadConfig(); } catch (e) {
      expect((e as ConfigError).missing).toEqual(
        expect.arrayContaining(['BLUESKY_HANDLE', 'BLUESKY_CLIENT_METADATA_URL', 'BLUESKY_REDIRECT_URI', 'API_BASE_URL', 'API_CLIENT_SECRET']),
      );
    }
  });

  it('loads defaults for optional keys', () => {
    Object.assign(process.env, FILE_ENV);
    const cfg = loadConfig();
    expect(cfg.blueskyHandle).toBe('revue-de-presse.org');
    expect(cfg.blueskyPdsUrl).toBe('https://bsky.social');
    expect(cfg.tz).toBe('Europe/Paris');
    expect(cfg.logLevel).toBe('info');
    expect(cfg.postFooterUrls['fr-FR']).toContain('play.google.com');
    expect(cfg.postFooterUrls['en-US']).toContain('hl=en');
    expect(cfg.newsletterUrls).toEqual({
      fr: 'https://revue-de-presse.org/lettre-quotidienne',
      'coop-medias': 'https://revue-de-presse.org/lettre-quotidienne-coop-medias',
      'us': 'https://revue-de-presse.org/en-US/daily-newsletter',
    });
    // Coop-médias is built in but not published until enabled.
    expect(cfg.publishLists).toEqual(['fr']);
    expect(cfg.postHashtags['fr-FR']).toBe('#RevueDePresse');
    expect(cfg.postHashtags['en-US']).toBe('#PressReview');
  });

  // The template ships every deployment-owned value empty, and an empty TZ
  // reaches Intl as a timezone name rather than as an absence.
  it('reads an empty TZ as unset, not as a timezone', () => {
    Object.assign(process.env, FILE_ENV, { TZ: '' });
    const cfg = loadConfig();
    expect(cfg.tz).toBe('Europe/Paris');
    expect(() =>
      new Intl.DateTimeFormat('en-CA', { timeZone: cfg.tz }).format(new Date()),
    ).not.toThrow();
  });

  it('env mode does not require BLUESKY_SESSION_FILE / BLUESKY_STATE_FILE', () => {
    Object.assign(process.env, BASE_ENV, { BLUESKY_OAUTH_SESSION: 'b64-blob' });
    const cfg = loadConfig();
    expect(cfg.blueskyOauthSessionEnv).toBe('b64-blob');
  });

  it('exposes BLUESKY_ROTATED_SESSION_FILE when set', () => {
    Object.assign(process.env, FILE_ENV, { BLUESKY_ROTATED_SESSION_FILE: '/tmp/rot.json' });
    expect(loadConfig().blueskyRotatedSessionFile).toBe('/tmp/rot.json');
  });

  it('exposes BLUESKY_ROTATED_STATE_FILE when set', () => {
    Object.assign(process.env, FILE_ENV, { BLUESKY_ROTATED_STATE_FILE: '/tmp/state.json' });
    expect(loadConfig().blueskyRotatedStateFile).toBe('/tmp/state.json');
  });

  it('defaults blueskyRotatedStateFile to null', () => {
    Object.assign(process.env, FILE_ENV);
    expect(loadConfig().blueskyRotatedStateFile).toBeNull();
  });

  it('publishes the lists BLUESKY_PUBLISH_LISTS names, refusing unknown ones', () => {
    Object.assign(process.env, FILE_ENV, { BLUESKY_PUBLISH_LISTS: 'fr, coop-medias' });
    expect(loadConfig().publishLists).toEqual(['fr', 'coop-medias']);
    Object.assign(process.env, { BLUESKY_PUBLISH_LISTS: 'fr,nope' });
    expect(() => loadConfig()).toThrow(/BLUESKY_PUBLISH_LISTS/);
    delete process.env.BLUESKY_PUBLISH_LISTS;
  });
});

describe('the French lists are not moved by the US edition', () => {
  it('keeps every French newsletter default on an address the site answers today', () => {
    Object.assign(process.env, FILE_ENV);
    const urls = loadConfig().newsletterUrls;

    for (const list of ['fr', 'coop-medias'] as const) {
      expect(urls[list]).toBeDefined();
      expect(urls[list]).not.toContain('/fr-FR/');
    }
  });

  it('leaves the US default on its own edition, the only one the site does not serve yet', () => {
    Object.assign(process.env, FILE_ENV);
    expect(loadConfig().newsletterUrls['us']).toContain('/en-US/');
  });
});
