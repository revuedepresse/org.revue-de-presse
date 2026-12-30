import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { ConfigError, SETTINGS, fileBaseFor, loadEnv, statePathFor } from './env.ts';

const MODULE_DIR = resolve('/module');
const NOON = new Date('2026-12-29T12:00:00Z');

const DEPLOYED = {
  THREADS_MEDIA_BASE_URL: 'https://media.example.org/threads',
  THREADS_MEDIA_DIR: 'media',
  PUBLISHER_LIST: 'fr',
};

const LIVE = {
  ...DEPLOYED,
  PUBLISH_MODE: 'live',
  THREADS_ACCESS_TOKEN: 'token',
  THREADS_USER_ID: '12345',
  API_CLIENT_SECRET: 'secret',
};

const load = (source: Record<string, string | undefined>, now = NOON) =>
  loadEnv(source, { moduleDir: MODULE_DIR, now });

const TEMPLATE = readFileSync(fileURLToPath(new URL('../.env.local.dist', import.meta.url)), 'utf8');
const template = Object.fromEntries(
  TEMPLATE.split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);

// Read by bin/bootstrap-auth.ts, not by the daily thread.
const BOOTSTRAP_ONLY = ['THREADS_APP_ID', 'THREADS_APP_SECRET', 'THREADS_REDIRECT_URI'];
// Given on the command line for one run, never kept in a file.
const PER_RUN = ['PUBLISHER_LIST', 'DATE_OVERRIDE'];

describe('loadEnv', () => {
  it('refuses to publish until PUBLISH_MODE says so in so many words', () => {
    for (const mode of [undefined, '', 'dry']) {
      expect(load({ ...LIVE, PUBLISH_MODE: mode }).publishMode).toBe('dry');
    }
    for (const mode of ['LIVE', 'true', '1', 'yes', ' live']) {
      expect(() => load({ ...LIVE, PUBLISH_MODE: mode })).toThrow(ConfigError);
    }
    expect(load(LIVE).publishMode).toBe('live');
  });

  it('refuses without THREADS_MEDIA_BASE_URL', () => {
    for (const value of [undefined, '']) {
      expect(() => load({ ...DEPLOYED, THREADS_MEDIA_BASE_URL: value })).toThrow(/THREADS_MEDIA_BASE_URL/);
    }
    expect(() => load({ ...DEPLOYED, THREADS_MEDIA_BASE_URL: 'http://media.example.org' }))
      .toThrow(/THREADS_MEDIA_BASE_URL/);
  });

  it('takes a minted URL in place of a base URL', () => {
    const minted = 'https://api.example.org/api/threads/media/BYZ1gHhB7kPqoXr2tN4wUvCdEfGh';
    const env = load({
      ...DEPLOYED,
      THREADS_MEDIA_BASE_URL: undefined,
      THREADS_VIDEO_URL: minted,
    });
    expect(env.videoUrl).toBe(minted);
    expect(env.mediaBaseUrl).toBeUndefined();
  });

  it('refuses when neither a minted URL nor a base URL is given', () => {
    expect(() => load({ ...DEPLOYED, THREADS_MEDIA_BASE_URL: undefined }))
      .toThrow(/THREADS_VIDEO_URL|THREADS_MEDIA_BASE_URL/);
  });

  it('refuses a minted URL that is not https', () => {
    expect(() => load({ ...DEPLOYED, THREADS_VIDEO_URL: 'http://api.example.org/x' }))
      .toThrow(/THREADS_VIDEO_URL/);
  });

  it('refuses without somewhere to stage the video', () => {
    expect(() => load({ ...DEPLOYED, THREADS_MEDIA_DIR: '' })).toThrow(/THREADS_MEDIA_DIR/);
  });

  it('refuses to publish without the credentials it needs', () => {
    for (const key of ['THREADS_ACCESS_TOKEN', 'THREADS_USER_ID', 'API_CLIENT_SECRET']) {
      expect(() => load({ ...LIVE, [key]: '' })).toThrow(new RegExp(key));
    }
    expect(() => load(DEPLOYED)).not.toThrow();
  });

  it('refuses a log level the logger does not know', () => {
    for (const level of ['verbose', 'warning']) {
      expect(() => load({ ...DEPLOYED, LOG_LEVEL: level })).toThrow(ConfigError);
    }
    expect(load({ ...DEPLOYED, LOG_LEVEL: 'debug' }).logLevel).toBe('debug');
    expect(load({ ...DEPLOYED, LOG_LEVEL: 'INFO' }).logLevel).toBe('info');
    expect(load({ ...DEPLOYED, LOG_LEVEL: 'Warn' }).logLevel).toBe('warn');
    expect(load({ ...DEPLOYED, LOG_LEVEL: '' }).logLevel).toBe('info');
  });

  it('says what a refused setting would have accepted', () => {
    expect(() => load({ ...DEPLOYED, PUBLISH_MODE: 'yes' })).toThrow(/PUBLISH_MODE: accepts live or dry/);
    expect(() => load({ ...DEPLOYED, DATE_OVERRIDE: 'today' })).toThrow(/DATE_OVERRIDE: must be a day/);
    expect(() => load({ ...DEPLOYED, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL: must be a log level/);
  });

  it('takes a publisher list and rejects one it does not know', () => {
    for (const list of ['fr', 'coop-medias', 'us']) {
      expect(load({ ...DEPLOYED, PUBLISHER_LIST: list }).list).toBe(list);
    }
    for (const list of [undefined, '', 'de', 'FR']) {
      expect(() => load({ ...DEPLOYED, PUBLISHER_LIST: list })).toThrow(/PUBLISHER_LIST/);
    }
  });

  it('defaults the day to yesterday in the list\'s own zone', () => {
    // 02:00 UTC on the 29th: the 29th in Paris, still the 28th in New York.
    const night = new Date('2026-12-29T02:00:00Z');
    expect(load(DEPLOYED, night).date).toBe('2026-12-28');
    expect(load({ ...DEPLOYED, PUBLISHER_LIST: 'coop-medias' }, night).date).toBe('2026-12-28');
    expect(load({ ...DEPLOYED, PUBLISHER_LIST: 'us' }, night).date).toBe('2026-12-27');
    // Across a month boundary and a change of clocks.
    expect(load(DEPLOYED, new Date('2026-02-28T23:30:00Z')).date).toBe('2026-02-28');
    expect(load(DEPLOYED, new Date('2026-03-29T22:30:00Z')).date).toBe('2026-03-29');
  });

  it('takes a day given for one run, and refuses one that does not exist', () => {
    expect(load({ ...DEPLOYED, DATE_OVERRIDE: '2026-12-01' }).date).toBe('2026-12-01');
    for (const date of ['2026-02-30', '01/12/2026']) {
      expect(() => load({ ...DEPLOYED, DATE_OVERRIDE: date })).toThrow(/DATE_OVERRIDE/);
    }
  });

  it('keeps the thread record beside the renders, wherever the run is started from', () => {
    const unset = load(DEPLOYED);
    expect(unset.renderDir).toBe(resolve(MODULE_DIR, '../tiktok/out'));
    expect(unset.statePath).toBe(statePathFor(unset.renderDir));

    expect(load({ ...DEPLOYED, THREADS_RENDER_DIR: '' }).statePath).toBe(unset.statePath);

    const relative = load({ ...DEPLOYED, THREADS_RENDER_DIR: 'renders/' });
    expect(relative.statePath).toBe(resolve(MODULE_DIR, 'renders', 'threads-state.json'));
    expect(relative.mediaDir).toBe(resolve(MODULE_DIR, 'media'));
  });

  it('selects optional adapters without changing the state path', () => {
    const custom = load(DEPLOYED);
    expect(custom.lockAdapter).toBe('custom');
    expect(custom.stateStoreAdapter).toBe('custom');

    const selected = load({
      ...DEPLOYED,
      THREADS_LOCK_ADAPTER: 'proper-lockfile',
      THREADS_STATE_STORE_ADAPTER: 'sqlite',
    });
    expect(selected.lockAdapter).toBe('proper-lockfile');
    expect(selected.stateStoreAdapter).toBe('sqlite');
    expect(selected.statePath).toBe(custom.statePath);

    const blank = load({ ...DEPLOYED, THREADS_LOCK_ADAPTER: '', THREADS_STATE_STORE_ADAPTER: '' });
    expect(blank.lockAdapter).toBe('custom');
    expect(blank.stateStoreAdapter).toBe('custom');
    expect(() => load({ ...DEPLOYED, THREADS_LOCK_ADAPTER: 'other' })).toThrow(/THREADS_LOCK_ADAPTER/);
    expect(() => load({ ...DEPLOYED, THREADS_STATE_STORE_ADAPTER: 'other' })).toThrow(/THREADS_STATE_STORE_ADAPTER/);
  });

  it('addresses each list\'s own day page and newsletter unless told otherwise', () => {
    const us = load({ ...DEPLOYED, PUBLISHER_LIST: 'us', DATE_OVERRIDE: '2026-12-28' });
    expect(us.dayUrl).toMatch(/\/en-US\/2026-12-28\//);
    expect(us.newsletterUrl).toMatch(/\/en-US\/daily-newsletter$/);
    expect(us.appUrl).toMatch(/hl=en$/);

    const given = load({
      ...DEPLOYED,
      NUXT_PUBLIC_SITE_ORIGIN: 'https://site.example.org/',
      NEWSLETTER_URL: 'https://site.example.org/letter',
      APP_URL: 'https://site.example.org/app',
    });
    expect(given.dayUrl).toMatch(/^https:\/\/site\.example\.org\/2026-/);
    expect(given.newsletterUrl).toBe('https://site.example.org/letter');
    expect(given.appUrl).toBe('https://site.example.org/app');
  });

  it('names a render the way the publisher that writes it does', () => {
    expect(fileBaseFor('2026-12-28', 'fr')).toBe('2026-12-28');
    expect(fileBaseFor('2026-12-28', 'us')).toBe('2026-12-28-us');
    expect(fileBaseFor('2026-12-28', 'coop-medias')).toBe('2026-12-28-coop-medias');
  });
});

describe('.env.local.dist', () => {
  it('names every variable the template declares', () => {
    const read = [...SETTINGS.filter((key) => !PER_RUN.includes(key)), ...BOOTSTRAP_ONLY];
    expect(Object.keys(template).sort()).toEqual(read.sort());
  });

  it('chooses no address, path or credential of its own', () => {
    const stated = Object.entries(template)
      .filter(([key, value]) => value !== '' && key !== 'LOG_LEVEL' && key !== 'TZ');
    expect(stated).toEqual([]);
  });

  it('refuses to run as shipped, naming a setting it genuinely lacks', () => {
    expect(() => load({ ...template, PUBLISHER_LIST: 'fr' })).toThrow(/THREADS_MEDIA_DIR/);
  });
});

describe('a blank line means unset, for every setting', () => {
  it('accepts a blank media base URL when a video URL is given', () => {
    const env = load({
      ...DEPLOYED,
      THREADS_MEDIA_BASE_URL: '',
      THREADS_VIDEO_URL: 'https://api.example.org/offered/abc.mp4',
    });

    expect(env.mediaBaseUrl).toBeUndefined();
    expect(env.videoUrl).toBe('https://api.example.org/offered/abc.mp4');
  });

  it('accepts a blank video URL when a media base URL is given', () => {
    const env = load({ ...DEPLOYED, THREADS_VIDEO_URL: '' });

    expect(env.videoUrl).toBeUndefined();
    expect(env.mediaBaseUrl).toBe('https://media.example.org/threads');
  });

  it('still refuses when both are blank, naming what to set', () => {
    expect(() => load({ ...DEPLOYED, THREADS_MEDIA_BASE_URL: '', THREADS_VIDEO_URL: '' }))
      .toThrow(/set THREADS_VIDEO_URL to a minted URL, or THREADS_MEDIA_BASE_URL/);
  });
});
