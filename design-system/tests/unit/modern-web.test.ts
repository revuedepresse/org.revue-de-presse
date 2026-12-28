import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { styleSheet, stylesFor } from './_styles';

const tokens = () =>
  readFileSync(fileURLToPath(new URL('../../src/tokens/tokens.css', import.meta.url)), 'utf8');

// Two platform defaults that the stylesheet is the only place to set.
describe('viewport-relative heights', () => {
  it('use dynamic viewport units, not static vh', () => {
    // `100vh` is the largest viewport, so a mobile browser whose toolbar is
    // showing crops the bottom of a full-height section and the page jumps as
    // the toolbar retracts. `dvh` tracks the viewport as it actually is.
    expect(styleSheet()).not.toMatch(/:\s*(?:min-|max-)?[0-9.]+vh\b/);
    expect(styleSheet()).toMatch(/[0-9.]+dvh\b/);
  });
});

describe('colour scheme', () => {
  it('is declared, so the browser paints its own UI to match', () => {
    // Without it, scrollbars and form controls are rendered for whichever
    // scheme the OS prefers, which need not be the one the page paints.
    expect(tokens()).toMatch(/color-scheme:\s*light\b/);
  });
});

/**
 * The text of every at-rule block in the sheet whose prelude names `query`,
 * braces balanced, so a test can ask what a block holds rather than whether
 * the sheet mentions something somewhere.
 */
const blocksNaming = (sheet: string, query: string): string[] => {
  const found: string[] = [];
  let from = 0;
  for (;;) {
    const at = sheet.indexOf(query, from);
    if (at === -1) return found;
    const opens = sheet.indexOf('{', at);
    let depth = 0;
    let end = opens;
    for (let i = opens; i < sheet.length; i += 1) {
      if (sheet[i] === '{') depth += 1;
      if (sheet[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    found.push(sheet.slice(at, end + 1));
    from = end + 1;
  }
};

describe('the year review asks for motion rather than taking it back', () => {
  const map = () => stylesFor('Topic map');

  it('declares each of the map’s animations where motion is welcome', () => {
    const welcomed = blocksNaming(map(), 'prefers-reduced-motion: no-preference').join('\n');
    for (const name of ['rdp-topic-map-dot', 'rdp-topic-map-sweep', 'rdp-topic-map-travel']) {
      expect(welcomed, `${name} is declared for every reader`).toContain(name);
    }
  });

  it('takes nothing back from a reader who asked for less of it', () => {
    for (const block of blocksNaming(map(), 'prefers-reduced-motion: reduce')) {
      expect(block).not.toMatch(/animation:\s*none/);
      expect(block).not.toMatch(/transition:\s*none/);
    }
  });

  it('keeps the plain state plain: the marks move only where motion is welcome', () => {
    const welcomed = blocksNaming(map(), 'prefers-reduced-motion: no-preference').join('\n');
    // The year switch resizes every mark; that travel is the movement a
    // reader can ask not to see.
    expect(welcomed).toMatch(/r 420ms/);
  });
});

describe('the row of readings hints at the readings off its edge', () => {
  const tabs = () => stylesFor('Tabs');

  it('registers the fade widths, so they interpolate instead of jumping', () => {
    expect(styleSheet()).toMatch(/@property --rdp-tabs-fade-start/);
    expect(styleSheet()).toMatch(/@property --rdp-tabs-fade-end/);
  });

  it('fades each edge the row has more tabs beyond', () => {
    expect(tabs()).toMatch(/mask:/);
    expect(tabs()).toMatch(/animation-timeline:\s*scroll\(self inline\)/);
  });
});
