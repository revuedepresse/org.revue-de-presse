import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const styles = join(process.cwd(), 'src/styles');

describe('the shared stylesheets are valid CSS', () => {
  const sheets = readdirSync(styles).filter((name) => name.endsWith('.css'));

  it.each(sheets)('%s carries no merge conflict residue', (name) => {
    const css = readFileSync(join(styles, name), 'utf-8');
    // A stray "||||||| base" survived a conflict resolution and took the whole
    // site's styling down: lightningcss read it as a namespace selector and
    // the production build failed, while dev served the page unstyled.
    const markers = css
      .split('\n')
      .map((line, index) => ({ line, at: index + 1 }))
      .filter(({ line }) => /^(<{7}|\|{7}|={7}|>{7})(\s|$)/.test(line));
    expect(markers, `conflict markers in ${name}: ${JSON.stringify(markers)}`).toEqual([]);
  });

  it.each(sheets)('%s has balanced braces', (name) => {
    const css = readFileSync(join(styles, name), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
    const open = (css.match(/\{/g) ?? []).length;
    const close = (css.match(/\}/g) ?? []).length;
    expect({ name, open, close }).toEqual({ name, open, close: open });
  });
});
