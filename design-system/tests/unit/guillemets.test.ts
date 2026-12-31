import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// A guillemet is set against the words it encloses with a no-break space:
// a closing » left alone at the start of a line is the fault this guards.
const BREAKING = /(?:[ \t\r\n]»|«[ \t\r\n])/;

const components = join(__dirname, '../../src/components');

describe('the written French of the design system', () => {
  for (const file of readdirSync(components).filter((name) => name.endsWith('.vue'))) {
    it(`sets every guillemet of ${file} against its words`, () => {
      const source = readFileSync(join(components, file), 'utf8');
      // The template's own line breaks collapse to spaces in the browser, so
      // a guillemet at the end of a line is a breaking space too.
      const written = source.replace(/&nbsp;/g, '\u00a0');
      const offender = written.split('\n').find((line) => BREAKING.test(line));
      expect(offender ?? '', offender ?? '').not.toMatch(BREAKING);
      expect(written.replace(/\n\s*/g, ' ')).not.toMatch(BREAKING);
    });
  }
});
