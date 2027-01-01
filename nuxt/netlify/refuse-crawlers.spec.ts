import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pathForPage } from '@revue-de-presse/addresses';

const RULES = JSON.stringify({ crawlers: ['ExampleCrawler'], refused: ['ExampleCopier'], addresses: ['198.51.100.8'], watched: ['ExampleBrowser'] });

vi.stubGlobal('Netlify', { env: { get: () => RULES } });
const { default: refuse, config } = await import('./edge-functions/refuse-crawlers');

const ask = (agent: string, { path = '/', address = '192.0.2.1', method = 'GET' } = {}) =>
  refuse(
    new Request(`https://example.org${path}`, { method, headers: { 'user-agent': agent } }),
    { ip: address },
  );

beforeEach(() => vi.stubGlobal('Netlify', { env: { get: () => RULES } }));
afterEach(() => vi.unstubAllGlobals());

describe('the refusal', () => {
  it('says so clearly, in both languages, and is kept by no cache', async () => {
    const answer = ask('ExampleCrawler/1.4');
    expect(answer?.status).toBe(403);
    expect(answer?.headers.get('cache-control')).toBe('no-store');
    const page = await answer?.text();
    expect(page).toContain('Accès refusé');
    expect(page).toContain('Access refused');
  });

  it('sends no page to a HEAD', async () => {
    expect(await ask('ExampleCrawler/1.4', { method: 'HEAD' })?.text()).toBe('');
  });

  it('lets a reader through to the site', () => {
    expect(ask('ExampleBrowser/1.0')).toBeUndefined();
  });

  it('reads the refused addresses from the settings', () => {
    expect(ask('ExampleBrowser/1.0', { address: '198.51.100.8' })?.status).toBe(403);
  });

  it('serves a watched name when nothing is set', () => {
    vi.stubGlobal('Netlify', { env: { get: () => undefined } });
    expect(ask('ExampleBrowser/1.0', { address: '' })).toBeUndefined();
  });
});

describe('where it stands', () => {
  it('is run for the names the settings hold', () => {
    expect('ExampleCopier/2.0').toMatch(new RegExp(config.header['user-agent']));
  });

  it('leaves readable every page the refusal points to', async () => {
    const page = await ask('ExampleCrawler/1.4')?.text();
    for (const locale of ['fr-FR', 'en-US'] as const) {
      expect(page).toContain(`href="${pathForPage('terms', locale)}"`);
      expect(config.excludedPath).toContain(pathForPage('terms', locale));
    }
  });

  it('does not let production be built without rules', async () => {
    vi.resetModules();
    vi.stubGlobal('Netlify', { env: { get: (name: string) => (name === 'CONTEXT' ? 'production' : undefined) } });
    await expect(import('./edge-functions/refuse-crawlers')).rejects.toThrow('REFUSAL_RULES is not set');
  });

  it('leaves the rules readable, and the site up if it breaks', () => {
    expect(config.excludedPath).toContain('/robots.txt');
    expect(config.onError).toBe('bypass');
  });
});
