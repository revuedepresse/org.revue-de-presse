import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLUESKY_ACCOUNT_HOST } from '@revue-de-presse/addresses/bluesky-hosts';
import { loadConfig, ConfigError } from '../src/config.ts';

// What the template promises a deployment: it names every setting and
// chooses none of them. A value left in it is a value some fork publishes
// by accident, and a key missing from it is one nobody knows to set — so
// the file is read here rather than described.
const TEMPLATE = fileURLToPath(new URL('../.env.local.dist', import.meta.url));

function parseTemplate(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    out[trimmed.slice(0, eq)] = trimmed.slice(eq + 1).replace(/^"(.*)"$/, '$1');
  }
  return out;
}

const template = parseTemplate(readFileSync(TEMPLATE, 'utf8'));

// What this module may state: two paths inside the module, and a log level.
// Everything else belongs to whoever deploys it.
const MAY_CARRY_A_VALUE = new Set([
  'BLUESKY_SESSION_FILE',
  'BLUESKY_STATE_FILE',
  'LOG_LEVEL',
]);

describe('.env.local.dist', () => {
  let saved: NodeJS.ProcessEnv;

  beforeEach(() => {
    saved = { ...process.env };
    for (const k of Object.keys(process.env)) {
      if (k.startsWith('BLUESKY_') || k.startsWith('API_') || k.startsWith('POST_') ||
          k.startsWith('NEWSLETTER_URL') || k === 'TZ' || k === 'LOG_LEVEL') {
        delete process.env[k];
      }
    }
  });

  afterEach(() => {
    process.env = saved;
  });

  it('names no host, address or identity of its own', () => {
    const stated = Object.entries(template)
      .filter(([key, value]) => value !== '' && !MAY_CARRY_A_VALUE.has(key));
    expect(stated).toEqual([]);
  });

  it('offers a key for every list the publisher knows a newsletter for', () => {
    expect(Object.keys(template)).toEqual(
      expect.arrayContaining(['NEWSLETTER_URL', 'NEWSLETTER_URL_COOP_MEDIAS', 'NEWSLETTER_URL_US']),
    );
  });

  it('refuses to run as shipped, naming what the deployment must supply', () => {
    Object.assign(process.env, template);
    let err: unknown;
    try {
      loadConfig();
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ConfigError);
    expect((err as ConfigError).missing).toEqual([
      'BLUESKY_HANDLE',
      'BLUESKY_CLIENT_METADATA_URL',
      'BLUESKY_REDIRECT_URI',
      'API_BASE_URL',
      'API_CLIENT_SECRET',
    ]);
  });

  it('says which lists it wants rather than guessing one', () => {
    Object.assign(process.env, template, {
      BLUESKY_HANDLE: 'example.org',
      BLUESKY_CLIENT_METADATA_URL: 'https://example.org/m.json',
      BLUESKY_REDIRECT_URI: 'https://example.org/cb',
      API_BASE_URL: 'https://api.example.org',
      API_CLIENT_SECRET: 'secret',
    });
    expect(() => loadConfig()).toThrow(/BLUESKY_PUBLISH_LISTS names no list/);
  });

  it('loads once the deployment has answered, carrying nothing of its own', () => {
    Object.assign(process.env, template, {
      BLUESKY_HANDLE: 'example.org',
      BLUESKY_CLIENT_METADATA_URL: 'https://example.org/m.json',
      BLUESKY_REDIRECT_URI: 'https://example.org/cb',
      API_BASE_URL: 'https://api.example.org',
      API_CLIENT_SECRET: 'secret',
      BLUESKY_PUBLISH_LISTS: 'fr',
    });
    const cfg = loadConfig();
    expect(cfg.publishLists).toEqual(['fr']);
    expect(cfg.blueskyPdsUrl).toBe(BLUESKY_ACCOUNT_HOST);
    // Blank optionals drop their line rather than falling back to someone
    // else's newsletter, store listing or hashtag.
    expect(cfg.postHashtags['fr-FR']).toBe('');
    expect(cfg.postFooterUrls['en-US']).toBe('');
    expect(cfg.newsletterUrls['us']).toBe('');
    // A timezone is the one blank that cannot be left blank downstream.
    expect(() =>
      new Intl.DateTimeFormat('en-CA', { timeZone: cfg.tz }).format(new Date()),
    ).not.toThrow();
  });
});
