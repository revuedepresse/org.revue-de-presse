// The shell is drawn in both editions. An address written out in French is
// a way out of the US edition: the footer link and the navigation case both
// named the French review whatever the reader was reading.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const shell = readFileSync(join(__dirname, 'AppShell.vue'), 'utf8');

describe('the shell’s way to the year review', () => {
  it('writes no review address out in French', () => {
    const written = [...shell.matchAll(/[`'"]\/revue-de-l-annee-[^`'"]*/g)].map((m) => m[0]);

    expect(written, 'these leave whichever edition the reader is in').toEqual([]);
  });

  it('names the review in the reader’s own language', () => {
    expect(shell).not.toMatch(/yearReviewLabel = computed\(\(\) => `Revue de l/);
  });
});
