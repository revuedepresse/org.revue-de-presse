// The flag is how a reader crosses editions, so where it lands is the
// address they keep, bookmark and send. It has to be the canonical one:
// every edition is prefixed, and the prefixless spelling only redirects.

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { counterpartPath } from './addresses';
import { setUsEditionEnabled } from './editions';

describe('where the flag lands', () => {
  beforeEach(() => setUsEditionEnabled(true));
  afterEach(() => setUsEditionEnabled(undefined));

  const crossings: [from: string, to: 'fr-FR' | 'en-US', expected: string][] = [
    ['/en-US/live', 'fr-FR', '/fr-FR/en-direct'],
    ['/fr-FR/en-direct', 'en-US', '/en-US/live'],
    ['/en-US', 'fr-FR', '/fr-FR'],
    ['/fr-FR', 'en-US', '/en-US'],
  ];

  for (const [from, to, expected] of crossings) {
    it(`sends ${from} to ${expected}`, () => {
      expect(counterpartPath(from, to)).toBe(expected);
    });
  }

  it('never lands on a prefixless address, whatever page it starts from', () => {
    const pages = ['/en-US/live', '/en-US/sources', '/en-US/support', '/en-US/contact'];

    for (const page of pages) {
      const landed = counterpartPath(page, 'fr-FR');
      expect(landed.startsWith('/fr-FR'), `${page} landed on ${landed}`).toBe(true);
    }
  });
});
