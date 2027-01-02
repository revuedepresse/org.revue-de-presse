import { TraceMap } from '@jridgewell/trace-mapping';
import { describe, expect, it, vi } from 'vitest';
import { merged } from './issue-merge';
import { groupInSource, stackInSource } from './issue-source';

// The start of the built script is pages/live.vue, line 3, column 5.
const map = new TraceMap({
  version: 3,
  sources: ['../../../pages/live.vue'],
  names: ['openPost'],
  mappings: 'AAEIA',
});
const mapOf = async (script: string) => (script === 'AbC-1_2.js' ? map : undefined);
const SITE = 'https://revue-de-presse.org/_nuxt';

describe('a stack in the source', () => {
  it.each([
    ['Chromium', `at t (${SITE}/AbC-1_2.js:1:1)`],
    ['Chromium, unnamed', `at ${SITE}/AbC-1_2.js:1:1`],
    ['Chromium, async', `at async t (${SITE}/AbC-1_2.js:1:1)`],
    ['Firefox and Safari', `t@${SITE}/AbC-1_2.js:1:1`],
  ])('is found from a frame of %s', async (_browser, frame) => {
    expect(await stackInSource(`TypeError: x | ${frame}`, mapOf)).toBe(
      'TypeError: x | at openPost (pages/live.vue:3:5)',
    );
  });

  it.each([
    `at t (${SITE}/Other.js:1:1)`,
    `at t (${SITE}/AbC-1_2.js:9:1)`,
    'at eval (eval at evaluate (:377:30), <anonymous>:1:58)',
    'TypeError: x is not a function',
    '',
  ])('keeps what no map knows as it is: %s', async (frame) => {
    expect(await stackInSource(frame, mapOf)).toBe(frame);
  });

  it.each([
    'https://elsewhere.example/a.js',
    `${SITE}/../secret.js`,
    `${SITE}/%2e%2e/secret.js`,
    `${SITE}/a.js?x=1`,
  ])('asks for no map because of a forged address: %s', async (address) => {
    const asked = vi.fn(mapOf);
    await stackInSource(`at t (${address}:1:1)`, asked);
    expect(asked).not.toHaveBeenCalled();
  });

  it('names a dependency without the way to it', async () => {
    const inVue = new TraceMap({
      version: 3,
      sources: ['../../node_modules/.pnpm/vue@3/node_modules/vue/index.js'],
      names: [],
      mappings: 'AAAA',
    });
    expect(await stackInSource(`at t (${SITE}/a.js:1:1)`, async () => inVue)).toBe(
      'at t (node_modules/vue/index.js:1:1)',
    );
  });

  it('counts as one the stacks two builds gave the same fault', async () => {
    const met = (script: string) => ({
      fingerprint: 'abc',
      pattern: 'p',
      message: 'm',
      path: '/',
      time: 1,
      stack: `at t (${SITE}/${script}:1:1)`,
    });
    const [group] = merged([met('a.js'), met('b.js')]);
    const inSource = group && (await groupInSource(group, async () => map));
    expect([...(inSource?.stacks ?? [])]).toEqual([['at openPost (pages/live.vue:3:5)', 2]]);
  });
});
