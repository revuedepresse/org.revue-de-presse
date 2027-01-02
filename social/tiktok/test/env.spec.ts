import { describe, expect, it, beforeEach, vi } from 'vitest';
import { loadEnv } from '../src/env.ts';

const baseEnv = {
  API_BASE_URL: 'https://api.revue-de-presse.org',
  API_CLIENT_SECRET: 'apisec',
  NUXT_CAPTURE_URL: 'https://revue-de-presse.org',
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
    expect(env.NUXT_CAPTURE_URL).toBe('https://revue-de-presse.org');
    expect(env.API_BASE_URL).toBe('https://api.revue-de-presse.org');
    expect(env.API_CLIENT_SECRET).toBe('apisec');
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

  it('throws when API_CLIENT_SECRET is empty', () => {
    stubAll({ API_CLIENT_SECRET: '' });
    expect(() => loadEnv()).toThrow(/API_CLIENT_SECRET/);
  });

  it('rejects DATE_OVERRIDE not matching YYYY-MM-DD', () => {
    stubAll({ DATE_OVERRIDE: '2026/05/21' });
    expect(() => loadEnv()).toThrow(/DATE_OVERRIDE/);
  });

  it('accepts DATE_OVERRIDE=2026-05-21', () => {
    stubAll({ DATE_OVERRIDE: '2026-05-21' });
    expect(loadEnv().DATE_OVERRIDE).toBe('2026-05-21');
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

describe('an environment that still holds TikTok credentials', () => {
  it('is read without them', () => {
    stubAll({ TIKTOK_REFRESH_TOKEN: 'rt', PUBLISH_MODE: 'inbox', DRY_RUN: 'true' });
    expect(Object.keys(loadEnv()).filter((key) => /TIKTOK|PUBLISH_|DRY/.test(key))).toEqual([]);
  });
});

describe('ITEMS_PER_VIDEO', () => {
  it('ranks three posts unless told otherwise', () => {
    stubAll();
    expect(loadEnv().ITEMS_PER_VIDEO).toBe(3);
  });

  it('takes the count a run asks for', () => {
    stubAll({ ITEMS_PER_VIDEO: '10' });
    expect(loadEnv().ITEMS_PER_VIDEO).toBe(10);
  });

  it('refuses a count no video could show', () => {
    stubAll({ ITEMS_PER_VIDEO: '0' });
    expect(() => loadEnv()).toThrow(/ITEMS_PER_VIDEO/);
    stubAll({ ITEMS_PER_VIDEO: 'dix' });
    expect(() => loadEnv()).toThrow(/ITEMS_PER_VIDEO/);
  });
});

describe('VIDEO_FPS', () => {
  it('renders at 60 frames a second unless told otherwise', () => {
    stubAll({ ITEMS_PER_VIDEO: '10' });
    expect(loadEnv().VIDEO_FPS).toBe(60);
  });

  it('takes a rate within what a player will accept', () => {
    stubAll({ ITEMS_PER_VIDEO: '10', VIDEO_FPS: '30' });
    expect(loadEnv().VIDEO_FPS).toBe(30);
  });

  it('refuses a rate no player would show, or a fractional one', () => {
    for (const VIDEO_FPS of ['120', '12', '59.94']) {
      stubAll({ ITEMS_PER_VIDEO: '10', VIDEO_FPS });
      expect(() => loadEnv()).toThrow(/VIDEO_FPS/);
    }
  });
});
