import { describe, expect, it, beforeEach, vi } from 'vitest';
import { loadEnv } from '../src/env.ts';

const baseEnv = {
  TIKTOK_CLIENT_KEY: 'ck',
  TIKTOK_CLIENT_SECRET: 'cs',
  TIKTOK_REFRESH_TOKEN: 'rt',
  API_BASE_URL: 'https://api.revue-de-presse.org',
  API_CLIENT_SECRET: 'apisec',
  NUXT_CAPTURE_URL: 'https://revue-de-presse.org',
  PUBLISH_MODE: 'inbox',
};

function stubAll(overrides: Record<string, string | undefined> = {}): void {
  const merged: Record<string, string | undefined> = { ...baseEnv, ...overrides };
  for (const [k, v] of Object.entries(merged)) {
    if (v === undefined) vi.stubEnv(k, '');
    else vi.stubEnv(k, v);
  }
}

describe('loadEnv', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it('parses every required key with defaults applied', () => {
    stubAll();
    const env = loadEnv();
    expect(env.TIKTOK_CLIENT_KEY).toBe('ck');
    expect(env.PUBLISH_MODE).toBe('inbox');
    expect(env.NUXT_CAPTURE_URL).toBe('https://revue-de-presse.org');
    expect(env.API_BASE_URL).toBe('https://api.revue-de-presse.org');
    expect(env.API_CLIENT_SECRET).toBe('apisec');
    expect(env.DRY_RUN).toBe(false);
    expect(env.TIKTOK_SECRET_ROTATOR_PAT).toBeUndefined();
    expect(env.DATE_OVERRIDE).toBeUndefined();
    expect(env.LOG_LEVEL).toBe('info');
  });

  it('defaults the vetting reader and accepts only known adapters', () => {
    stubAll();
    expect(loadEnv().VETTING_HTML_READER).toBe('custom');
    stubAll({ VETTING_HTML_READER: 'cheerio' });
    expect(loadEnv().VETTING_HTML_READER).toBe('cheerio');
    stubAll({ VETTING_HTML_READER: '' });
    expect(loadEnv().VETTING_HTML_READER).toBe('custom');
    stubAll({ VETTING_HTML_READER: 'other' });
    expect(() => loadEnv()).toThrow(/VETTING_HTML_READER/);
  });

  it('throws when TIKTOK_REFRESH_TOKEN is empty', () => {
    stubAll({ TIKTOK_REFRESH_TOKEN: '' });
    expect(() => loadEnv()).toThrow(/TIKTOK_REFRESH_TOKEN/);
  });

  it('lets a dry run proceed without any TikTok credential', () => {
    stubAll({
      DRY_RUN: 'true',
      TIKTOK_CLIENT_KEY: '',
      TIKTOK_CLIENT_SECRET: '',
      TIKTOK_REFRESH_TOKEN: '',
    });

    const env = loadEnv();

    expect(env.DRY_RUN).toBe(true);
    expect(env.TIKTOK_REFRESH_TOKEN).toBeUndefined();
  });

  it('still demands them of a run that will publish', () => {
    stubAll({ DRY_RUN: 'false', TIKTOK_CLIENT_KEY: '' });
    expect(() => loadEnv()).toThrow(/TIKTOK_CLIENT_KEY/);
  });

  it('throws when API_CLIENT_SECRET is empty', () => {
    stubAll({ API_CLIENT_SECRET: '' });
    expect(() => loadEnv()).toThrow(/API_CLIENT_SECRET/);
  });

  it('rejects PUBLISH_MODE other than inbox or direct', () => {
    stubAll({ PUBLISH_MODE: 'draft' });
    expect(() => loadEnv()).toThrow(/PUBLISH_MODE/);
  });

  it('coerces DRY_RUN=true', () => {
    stubAll({ DRY_RUN: 'true' });
    expect(loadEnv().DRY_RUN).toBe(true);
  });

  it('rejects DATE_OVERRIDE not matching YYYY-MM-DD', () => {
    stubAll({ DATE_OVERRIDE: '2026/05/21' });
    expect(() => loadEnv()).toThrow(/DATE_OVERRIDE/);
  });

  it('accepts DATE_OVERRIDE=2026-05-21', () => {
    stubAll({ DATE_OVERRIDE: '2026-05-21' });
    expect(loadEnv().DATE_OVERRIDE).toBe('2026-05-21');
  });

  it('TIKTOK_SECRET_ROTATOR_PAT is optional', () => {
    stubAll({ TIKTOK_SECRET_ROTATOR_PAT: 'pat-xyz' });
    expect(loadEnv().TIKTOK_SECRET_ROTATOR_PAT).toBe('pat-xyz');
  });

  it('empty NUXT_CAPTURE_URL falls back to default', () => {
    stubAll({ NUXT_CAPTURE_URL: '' });
    expect(loadEnv().NUXT_CAPTURE_URL).toBe('https://revue-de-presse.org');
  });

  it('empty API_BASE_URL falls back to default', () => {
    stubAll({ API_BASE_URL: '' });
    expect(loadEnv().API_BASE_URL).toBe('https://api.revue-de-presse.org');
  });
});

describe('loadEnv with an application selected', () => {
  it('names the missing variable under the suffix the reader must set', () => {
    const previous = { ...process.env };
    process.env.TIKTOK_APP = 'sandbox';
    process.env.DRY_RUN = 'false';
    process.env.API_CLIENT_SECRET = 'api-secret';
    delete process.env.TIKTOK_CLIENT_KEY_SANDBOX;
    delete process.env.TIKTOK_CLIENT_SECRET_SANDBOX;
    delete process.env.TIKTOK_REFRESH_TOKEN_SANDBOX;

    try {
      expect(() => loadEnv()).toThrow(/TIKTOK_CLIENT_KEY_SANDBOX/);
    } finally {
      process.env = previous;
    }
  });

  it('publishes through the sandbox credentials when the sandbox is selected', () => {
    const previous = { ...process.env };
    process.env.TIKTOK_APP = 'sandbox';
    process.env.DRY_RUN = 'false';
    process.env.API_CLIENT_SECRET = 'api-secret';
    process.env.TIKTOK_CLIENT_KEY = 'prod-key';
    process.env.TIKTOK_CLIENT_KEY_SANDBOX = 'sbaw-key';
    process.env.TIKTOK_CLIENT_SECRET_SANDBOX = 'sbaw-secret';
    process.env.TIKTOK_REFRESH_TOKEN_SANDBOX = 'sbaw-token';

    try {
      const env = loadEnv();
      expect(env.TIKTOK_APP).toBe('sandbox');
      expect(env.TIKTOK_CLIENT_KEY).toBe('sbaw-key');
    } finally {
      process.env = previous;
    }
  });
});

describe('loadEnv rejects public posting from the CLI', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects PUBLISH_MODE=direct with a message pointing at the studio page', () => {
    stubAll({ PUBLISH_MODE: 'direct' });
    expect(() => loadEnv()).toThrow(/studio\/tiktok/);
  });
});

describe('ITEMS_PER_VIDEO', () => {
  it('ranks three posts unless told otherwise', () => {
    stubAll({ DRY_RUN: 'true' });
    expect(loadEnv().ITEMS_PER_VIDEO).toBe(3);
  });

  it('takes the count a run asks for', () => {
    stubAll({ DRY_RUN: 'true', ITEMS_PER_VIDEO: '10' });
    expect(loadEnv().ITEMS_PER_VIDEO).toBe(10);
  });

  it('refuses a count no video could show', () => {
    stubAll({ DRY_RUN: 'true', ITEMS_PER_VIDEO: '0' });
    expect(() => loadEnv()).toThrow(/ITEMS_PER_VIDEO/);
    stubAll({ DRY_RUN: 'true', ITEMS_PER_VIDEO: 'dix' });
    expect(() => loadEnv()).toThrow(/ITEMS_PER_VIDEO/);
  });
});

describe('VIDEO_FPS', () => {
  it('renders at 60 frames a second unless told otherwise', () => {
    stubAll({ DRY_RUN: 'true', ITEMS_PER_VIDEO: '10' });
    expect(loadEnv().VIDEO_FPS).toBe(60);
  });

  it('takes a rate within what a player will accept', () => {
    stubAll({ DRY_RUN: 'true', ITEMS_PER_VIDEO: '10', VIDEO_FPS: '30' });
    expect(loadEnv().VIDEO_FPS).toBe(30);
  });

  it('refuses a rate no player would show, or a fractional one', () => {
    for (const VIDEO_FPS of ['120', '12', '59.94']) {
      stubAll({ DRY_RUN: 'true', ITEMS_PER_VIDEO: '10', VIDEO_FPS });
      expect(() => loadEnv()).toThrow(/VIDEO_FPS/);
    }
  });
});
