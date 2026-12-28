import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path: string): string => readFileSync(join(here, '..', path), 'utf8');

// One failed request used to be the end of it: the reader was told to try
// again in a moment, with nothing to try with, and the page stayed as it was
// until they reloaded by hand.
describe('a day the site could not read is asked for again', () => {
  it('asks again itself before telling the reader anything', () => {
    const composable = read('composables/useHighlights.ts');
    const options = composable.slice(composable.indexOf("useFetch<unknown>('/api/highlights'"));

    expect(options).toMatch(/retry:\s*[1-9]/);
    expect(options).toMatch(/retryDelay:\s*\d+/);
  });

  it('offers the reader the control the message promises', () => {
    const shell = read('components/AppShell.vue');

    // The alert only carries a control where asking again can help: a day
    // that held nothing is not a day to re-ask for.
    expect(shell).toMatch(/retry-key|retryKey/);
    expect(shell).toMatch(/@retry="/);
  });
});
