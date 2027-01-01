import { createRequire } from 'node:module';
import * as compiler from 'vue/compiler-sfc';
import { describe, expect, it } from 'vitest';

// Spelled apart: explicit-any.test.ts refuses the word written as a type.
const ANY = 'any';

type Use = { keyword: string; line: number; text: string };
type Check = { typeKeywordsIn: (source: string, file: string, by: typeof compiler) => Use[] };

const { typeKeywordsIn }: Check = createRequire(import.meta.url)('../../../scripts/hooks/pre-push-type-keywords.cjs');

const found = (source: string, file = 'a.ts'): string[] =>
  typeKeywordsIn(source, file, compiler).map(({ keyword, line }) => `${keyword}:${line}`);

describe('the types a push may not add', () => {
  it.each([
    ['const a = b as Reading;', ['as:1']],
    ['const a = b as unknown as Reading;', ['as:1', 'unknown:1', 'as:1']],
    ['const a = <Reading>b;', ['as:1']],
    [`const a: ${ANY} = 1;`, ['any:1']],
    [`type A = Record<string, ${ANY}[]>;`, ['any:1']],
    ['const f = (a: unknown): string => String(a);', ['unknown:1']],
    ['const a = `${b as string}`;', ['as:1']],
  ])('finds them in %s', (source, uses) => {
    expect(found(source).sort()).toEqual([...uses].sort());
  });

  it.each([
    "const a = ['x'] as const;",
    "import { a as b } from 'c'; export { b as d };",
    `// ${ANY} word, as unknown as prose\nconst a = 'x as ${ANY}';`,
    `const known = { ${ANY}: 1, unknown: 2, as: 3 };`,
    'const isText = (a: unknown): a is string => typeof a === "string";',
    'function sure(a: unknown): asserts a is string {}',
    'try { f(); } catch (wrong: unknown) { g(wrong); }',
  ])('leaves alone %s', (source) => {
    expect(found(source)).toEqual([]);
  });

  it('still reads the body of a guard', () => {
    expect(found('const is = (a: unknown): a is B =>\n  (a as B).c;')).toEqual(['as:2']);
  });

  it('reads both scripts of a component, and says the line of the file', () => {
    const source = [
      '<script lang="ts">',
      'export type A = any;',
      '</script>',
      '<script setup lang="ts">',
      'const a = b as A;',
      '</script>',
      `<template><p>as ${ANY}</p></template>`,
    ].join('\n');
    expect(found(source, 'a.vue')).toEqual(['any:2', 'as:5']);
  });
});
