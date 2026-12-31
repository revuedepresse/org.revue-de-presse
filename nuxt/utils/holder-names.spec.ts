// An address carries an investor's id, because an id outlives a spelling.
// A title has to read as a name, so the two are kept side by side here —
// and held to the artifact, which is the only record of either.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOLDER_NAMES, holderNameOf, isHolder } from './holder-names';

const recorded = (): Record<string, string> =>
  Object.fromEntries(
    (
      JSON.parse(
        readFileSync('server/assets/revue-de-l-annee/media-holders.json', 'utf8'),
      ) as { id: string; label: string }[]
    ).map((holder) => [holder.id, holder.label]),
  );

describe('the names of the investors', () => {
  it('names every investor the artifact records', () => {
    expect(HOLDER_NAMES).toEqual(recorded());
  });

  it('reads an id back as the name it stands for', () => {
    expect(holderNameOf('alain-weill')).toBe('Alain Weill');
  });

  // An id the artifact has since dropped still has to read as something.
  it('falls back to the id when it names nobody recorded', () => {
    expect(holderNameOf('someone-not-recorded')).toBe('someone-not-recorded');
  });
});

describe('a name every object answers to', () => {
  it('is nobody’s', () => {
    expect(holderNameOf('constructor')).toBe('constructor');
    expect(isHolder('constructor')).toBe(false);
    expect(isHolder('alain-weill')).toBe(true);
  });
});
