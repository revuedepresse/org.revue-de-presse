import { styleSheet } from './_styles';
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// Seven page components each declared the same white card — background,
// radius, padding, colour, font — in their own <style> block. Byte-identical
// seven times over, which is how the accessibility page could reach for a
// token that does not exist and sit visibly wrong beside the others without
// anything noticing. One stylesheet owns the shape now; a page's own block
// keeps only what is genuinely its own.

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = join(__dirname, '../../src');
const componentsDir = join(src, 'components');
const read = (p: string) => readFileSync(join(src, p), 'utf8');

const PAGES = readdirSync(componentsDir).filter((f) => /Page\.lite\.tsx$|TermsOfService\.lite\.tsx$/.test(f));

// The declarations that were identical in all seven.
const SHARED = [
  /background:\s*var\(--color-white\)/,
  /border-radius:\s*var\(--radius-default\)/,
  /padding:\s*var\(--separation-3\)/,
];

describe('the document card lives in one stylesheet', () => {
  it('that stylesheet exists', () => {
    expect(existsSync(join(src, 'styles/document-page.css'))).toBe(true);
  });

  it('it defines the card and the shared headings', () => {
    const sheet = read('styles/document-page.css');
    expect(sheet).toMatch(/\.rdp-document\s*\{/);
    for (const rule of SHARED) expect(sheet).toMatch(rule);
    expect(sheet).toMatch(/\.rdp-document h1/);
    expect(sheet).toMatch(/\.rdp-document h2/);
  });

  it('the build serves it alongside the component blocks', () => {
    const built = styleSheet();
    expect(built).toMatch(/\.rdp-document\s*\{/);
  });

  it.each(PAGES)('%s wears the shared class', (file) => {
    const source = readFileSync(join(componentsDir, file), 'utf8');
    expect(source).toMatch(/class="rdp-document(\s|")/);
  });

  // Only the page's own root rule: a submit button or a table row inside the
  // page may legitimately paint itself white with the same radius, and two
  // pages do. What must not come back is the card being declared twice.
  it.each(PAGES)('%s does not re-declare the shared card on its root', (file) => {
    const source = readFileSync(join(componentsDir, file), 'utf8');
    const style = source.match(/<style>\{`([\s\S]*?)`\}<\/style>/)?.[1] ?? '';
    const root = source.match(/class="rdp-document[^"]*?\s(rdp-[\w-]+)"/)?.[1];
    expect(root, `${file} has no page class beside rdp-document`).toBeTruthy();

    const rootRule = style.match(new RegExp(`\\.${root}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
    const repeated = SHARED.filter((rule) => rule.test(rootRule)).map((r) => r.source);

    expect(repeated, `${file} repeats what .rdp-document already says`).toEqual([]);
  });
});
