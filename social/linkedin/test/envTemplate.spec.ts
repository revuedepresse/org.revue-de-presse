import { zoneForPublisherList } from '@revue-de-presse/social-shared/publisherLocale';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLUESKY_PUBLIC_API } from '@revue-de-presse/addresses/bluesky-hosts';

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

// What this module may state: LinkedIn's own API version, two paths inside
// the module, and a log level. Everything else belongs to whoever deploys it.
const MAY_CARRY_A_VALUE = new Set([
  'LINKEDIN_VERSION',
  'LINKEDIN_TOKEN_FILE',
  'LINKEDIN_STATE_FILE',
  'LOG_LEVEL',
]);

const SUPPLIED_BY_THE_DEPLOYMENT = {
  LINKEDIN_CLIENT_ID: 'cid',
  LINKEDIN_CLIENT_SECRET: 'csecret',
  LINKEDIN_REDIRECT_URI: 'https://example.org/cb',
  LINKEDIN_ORGANIZATION_URN: 'urn:li:organization:1',
  API_BASE_URL: 'https://api.example.org',
  API_CLIENT_SECRET: 'secret',
};

describe('.env.local.dist', () => {
  let saved: NodeJS.ProcessEnv;

  beforeEach(() => {
    saved = { ...process.env };
    for (const k of Object.keys(process.env)) {
      if (k.startsWith('LINKEDIN_') || k.startsWith('API_') || k.startsWith('POST_') ||
          k.startsWith('NEWSLETTER_URL') || k.startsWith('BLUESKY_') ||
          k === 'TZ' || k === 'LOG_LEVEL') {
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
      expect.arrayContaining(['NEWSLETTER_URL_FR', 'NEWSLETTER_URL_COOP_MEDIAS', 'NEWSLETTER_URL_US']),
    );
  });

  it('refuses to run as shipped, naming what the deployment must supply', async () => {
    Object.assign(process.env, template);
    const { loadConfig, ConfigError } = await import('../src/config.ts');
    let err: unknown;
    try {
      loadConfig();
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ConfigError);
    expect((err as InstanceType<typeof ConfigError>).missing.length).toBeGreaterThan(0);
  });

  it('says which lists it wants rather than guessing one', async () => {
    Object.assign(process.env, template, SUPPLIED_BY_THE_DEPLOYMENT);
    const { loadConfig } = await import('../src/config.ts');
    expect(() => loadConfig()).toThrow(/LINKEDIN_PUBLISH_LISTS names no list/);
  });

  it('loads once the deployment has answered, carrying nothing of its own', async () => {
    Object.assign(process.env, template, SUPPLIED_BY_THE_DEPLOYMENT, {
      LINKEDIN_PUBLISH_LISTS: 'fr',
    });
    const { loadConfig } = await import('../src/config.ts');
    const cfg = loadConfig();
    expect(cfg.publishLists).toEqual(['fr']);
    expect(cfg.blueskyPublicApiUrl).toBe(BLUESKY_PUBLIC_API);
    // Blank optionals drop their line rather than falling back to someone
    // else's newsletter, store listing or hashtag.
    expect(cfg.postHashtags['fr-FR']).toBe('');
    expect(cfg.postFooterUrls['en-US']).toBe('');
    expect(cfg.newsletterUrls['us']).toBe('');
    // A timezone is the one blank that cannot be left blank downstream, and it
    // is now the list that answers for it rather than a setting in the file.
    for (const list of cfg.publishLists) {
      expect(() =>
        new Intl.DateTimeFormat('en-CA', { timeZone: zoneForPublisherList(list) }).format(new Date()),
      ).not.toThrow();
    }
  });
});
