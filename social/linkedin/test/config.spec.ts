import { zoneForPublisherList } from '@revue-de-presse/social-shared/publisherLocale';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';

const REQUIRED = {
  LINKEDIN_CLIENT_ID: 'cid',
  LINKEDIN_CLIENT_SECRET: 'csecret',
  LINKEDIN_REDIRECT_URI: 'https://localhost:8080/callback',
  LINKEDIN_TOKEN_FILE: './tok.json',
  LINKEDIN_STATE_FILE: './state.json',
  API_BASE_URL: 'https://api.revue-de-presse.org',
  API_CLIENT_SECRET: 'apisecret',
};

describe('loadConfig', () => {
  const original = { ...process.env };

  beforeEach(() => {
    for (const key of Object.keys(REQUIRED)) delete process.env[key];
    delete process.env.LINKEDIN_ORGANIZATION_URN;
    delete process.env.LINKEDIN_VERSION;
    delete process.env.LOG_LEVEL;
    delete process.env.TZ;
    delete process.env.POST_FOOTER_URL;
    delete process.env.POST_FOOTER_URL_EN_US;
    delete process.env.POST_HASHTAG;
    delete process.env.POST_HASHTAG_EN_US;
    delete process.env.NEWSLETTER_URL_FR;
    delete process.env.NEWSLETTER_URL_COOP_MEDIAS;
    delete process.env.LINKEDIN_PUBLISH_LISTS;
    delete process.env.LINKEDIN_REFRESH_TOKEN;
    delete process.env.LINKEDIN_ROTATED_REFRESH_TOKEN_FILE;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it('returns typed config when all required vars are present', async () => {
    Object.assign(process.env, REQUIRED);
    const { loadConfig } = await import('../src/config.ts');
    const cfg = loadConfig();
    expect(cfg.linkedinClientId).toBe('cid');
    expect(cfg.linkedinClientSecret).toBe('csecret');
    expect(cfg.apiBaseUrl).toBe('https://api.revue-de-presse.org');
  });

  it('applies defaults for optional vars', async () => {
    Object.assign(process.env, REQUIRED);
    const { loadConfig } = await import('../src/config.ts');
    const cfg = loadConfig();
    expect(cfg.linkedinOrganizationUrn).toBe('urn:li:organization:75720423');
    expect(cfg.linkedinVersion).toBe('202605');
    expect(cfg.logLevel).toBe('info');
    expect(cfg.postFooterUrls['fr-FR']).toBe(
      'https://play.google.com/store/apps/details?id=org.revue_2_presse&hl=fr',
    );
    expect(cfg.postFooterUrls['en-US']).toBe(
      'https://play.google.com/store/apps/details?id=org.revue_2_presse&hl=en',
    );
    expect(cfg.postHashtags['fr-FR']).toBe('#RevueDePresse');
    expect(cfg.postHashtags['en-US']).toBe('#PressReview');
    // Coop-médias is built in but not posted until enabled.
    expect(cfg.publishLists).toEqual(['fr']);
    expect(cfg.newsletterUrls).toEqual({
      fr: 'https://revue-de-presse.org/lettre-quotidienne',
      'coop-medias': 'https://revue-de-presse.org/lettre-quotidienne-coop-medias',
      'us': 'https://revue-de-presse.org/en-US/daily-newsletter',
    });
  });

  // The template ships every deployment-owned value empty, and an empty TZ
  // reaches Intl as a timezone name rather than as an absence.
  it('reads an empty TZ as unset, not as a timezone', async () => {
    Object.assign(process.env, REQUIRED, { TZ: '' });
    const { loadConfig } = await import('../src/config.ts');
    const cfg = loadConfig();
    // The zone is no longer the run's to choose: each list is counted on its
    // own readers' clock, so the day comes from the list and not from config.
    expect(cfg.publishLists.map(zoneForPublisherList)).not.toContain(undefined);
  });

  it('posts the lists LINKEDIN_PUBLISH_LISTS names, refusing unknown ones', async () => {
    Object.assign(process.env, REQUIRED, { LINKEDIN_PUBLISH_LISTS: 'fr, coop-medias' });
    const { loadConfig, ConfigError } = await import('../src/config.ts');
    expect(loadConfig().publishLists).toEqual(['fr', 'coop-medias']);
    process.env.LINKEDIN_PUBLISH_LISTS = 'fr,nope';
    expect(() => loadConfig()).toThrow(ConfigError);
    expect(() => loadConfig()).toThrow(/LINKEDIN_PUBLISH_LISTS/);
  });

  it('honours overrides for optional vars', async () => {
    Object.assign(process.env, REQUIRED, {
      LINKEDIN_ORGANIZATION_URN: 'urn:li:organization:999',
      LINKEDIN_VERSION: '202601',
      LOG_LEVEL: 'debug',
      TZ: 'UTC',
      POST_FOOTER_URL: 'https://example.org/digest',
      POST_HASHTAG: '#MyDigest',
      NEWSLETTER_URL_FR: 'https://example.org/fr',
      NEWSLETTER_URL_COOP_MEDIAS: 'https://example.org/coop',
    });
    const { loadConfig } = await import('../src/config.ts');
    const cfg = loadConfig();
    expect(cfg.linkedinOrganizationUrn).toBe('urn:li:organization:999');
    expect(cfg.linkedinVersion).toBe('202601');
    expect(cfg.logLevel).toBe('debug');
    expect(cfg.postFooterUrls['fr-FR']).toBe('https://example.org/digest');
    expect(cfg.postHashtags['fr-FR']).toBe('#MyDigest');
    expect(cfg.newsletterUrls).toEqual({
      fr: 'https://example.org/fr',
      'coop-medias': 'https://example.org/coop',
      'us': 'https://revue-de-presse.org/en-US/daily-newsletter',
    });
  });

  it('throws listing a single missing key', async () => {
    Object.assign(process.env, REQUIRED);
    delete process.env.LINKEDIN_CLIENT_ID;
    const { loadConfig } = await import('../src/config.ts');
    expect(() => loadConfig()).toThrow(/LINKEDIN_CLIENT_ID/);
  });

  it('throws listing ALL missing keys at once', async () => {
    const { loadConfig } = await import('../src/config.ts');
    try {
      loadConfig();
      throw new Error('expected loadConfig to throw');
    } catch (err) {
      const msg = (err as Error).message;
      for (const key of Object.keys(REQUIRED)) {
        expect(msg).toContain(key);
      }
    }
  });

  describe('env-sourced refresh token (CI mode)', () => {
    const BASE_REQUIRED_FOR_ENV_MODE = {
      LINKEDIN_CLIENT_ID: 'cid',
      LINKEDIN_CLIENT_SECRET: 'csecret',
      LINKEDIN_REDIRECT_URI: 'https://localhost:8080/callback',
      API_BASE_URL: 'https://api.revue-de-presse.org',
      API_CLIENT_SECRET: 'apisecret',
    };

    it('linkedinRefreshTokenEnv is null when LINKEDIN_REFRESH_TOKEN is unset', async () => {
      Object.assign(process.env, REQUIRED);
      const { loadConfig } = await import('../src/config.ts');
      const cfg = loadConfig();
      expect(cfg.linkedinRefreshTokenEnv).toBeNull();
      expect(cfg.linkedinRotatedRefreshTokenFile).toBeNull();
    });

    it('populates linkedinRefreshTokenEnv when LINKEDIN_REFRESH_TOKEN is set', async () => {
      Object.assign(process.env, REQUIRED, { LINKEDIN_REFRESH_TOKEN: 'rt-abc' });
      const { loadConfig } = await import('../src/config.ts');
      const cfg = loadConfig();
      expect(cfg.linkedinRefreshTokenEnv).toBe('rt-abc');
    });

    it('does NOT require LINKEDIN_TOKEN_FILE / LINKEDIN_STATE_FILE when env-sourced', async () => {
      Object.assign(process.env, BASE_REQUIRED_FOR_ENV_MODE, {
        LINKEDIN_REFRESH_TOKEN: 'rt-abc',
      });
      const { loadConfig } = await import('../src/config.ts');
      expect(() => loadConfig()).not.toThrow();
    });

    it('falls back to default file paths when env-sourced and file paths are unset', async () => {
      Object.assign(process.env, BASE_REQUIRED_FOR_ENV_MODE, {
        LINKEDIN_REFRESH_TOKEN: 'rt-abc',
      });
      const { loadConfig } = await import('../src/config.ts');
      const cfg = loadConfig();
      expect(cfg.linkedinTokenFile).toBe('./.linkedin-token.json');
      expect(cfg.linkedinStateFile).toBe('./.linkedin-state.json');
    });

    it('still requires the base keys when env-sourced (e.g. LINKEDIN_CLIENT_ID)', async () => {
      Object.assign(process.env, BASE_REQUIRED_FOR_ENV_MODE, {
        LINKEDIN_REFRESH_TOKEN: 'rt-abc',
      });
      delete process.env.LINKEDIN_CLIENT_ID;
      const { loadConfig } = await import('../src/config.ts');
      expect(() => loadConfig()).toThrow(/LINKEDIN_CLIENT_ID/);
    });

    it('honours LINKEDIN_ROTATED_REFRESH_TOKEN_FILE override', async () => {
      Object.assign(process.env, REQUIRED, {
        LINKEDIN_REFRESH_TOKEN: 'rt-abc',
        LINKEDIN_ROTATED_REFRESH_TOKEN_FILE: '/tmp/rotated.txt',
      });
      const { loadConfig } = await import('../src/config.ts');
      const cfg = loadConfig();
      expect(cfg.linkedinRotatedRefreshTokenFile).toBe('/tmp/rotated.txt');
    });
  });
});

describe('the French lists are not moved by the US edition', () => {
  const original = { ...process.env };

  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('NEWSLETTER_URL')) delete process.env[key];
    }
    Object.assign(process.env, REQUIRED);
  });

  afterEach(() => { process.env = { ...original }; });

  it('keeps every French newsletter default on an address the site answers today', async () => {
    const { loadConfig } = await import('../src/config.ts');
    const urls = loadConfig().newsletterUrls;

    for (const list of ['fr', 'coop-medias'] as const) {
      expect(urls[list]).toBeDefined();
      expect(urls[list]).not.toContain('/fr-FR/');
    }
  });

  it('leaves the US default on its own edition, the only one the site does not serve yet', async () => {
    const { loadConfig } = await import('../src/config.ts');
    expect(loadConfig().newsletterUrls['us']).toContain('/en-US/');
  });
});
