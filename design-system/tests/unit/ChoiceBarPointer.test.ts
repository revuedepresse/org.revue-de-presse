// The short label is a decoration: aria-hidden, drawn in place of the full
// one where there is no room for it. It still took the pointer, so a click
// aimed at the label it stands in for landed on nothing — and the reader's
// list never changed.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '../../src/styles/components.css'), 'utf8');

describe('the short label on a choice', () => {
  it('lets the pointer through to the choice it decorates', () => {
    // Several rules carry the class; the one that matters is the one that
    // shows it, where there is no room for the full label.
    const shown = [...css.matchAll(/\.rdp-choice-bar__short\s*\{[^}]*\}/g)]
      .map((found) => found[0])
      .filter((rule) => /display:\s*inline/.test(rule));

    expect(shown.length, 'no rule shows .rdp-choice-bar__short').toBeGreaterThan(0);
    for (const rule of shown) expect(rule).toMatch(/pointer-events:\s*none/);
  });
});
