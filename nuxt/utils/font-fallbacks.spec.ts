import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

const appVue = read('../app.vue');
const components = read('../../design-system/src/styles/components.css');

/** Each web font and the local face whose metrics stand in for it. */
const PAIRS = [
  { web: 'Signika', fallback: 'Signika Fallback' },
  { web: 'Roboto', fallback: 'Roboto Fallback' },
] as const;

describe('metric-matched fallback faces', () => {
  it.each(PAIRS)('declares one for $web', ({ fallback }) => {
    const face = appVue.match(
      new RegExp(`@font-face\\s*\\{[^}]*font-family:\\s*'${fallback}'[^}]*\\}`, 's'),
    );

    expect(face, `no @font-face for ${fallback}`).not.toBeNull();
    // Without these the fallback renders at its own metrics and the swap
    // reflows exactly as it did before.
    expect(face![0]).toMatch(/size-adjust:/);
    expect(face![0]).toMatch(/ascent-override:/);
    expect(face![0]).toMatch(/descent-override:/);
  });

  it.each(PAIRS)('has a local font for $fallback on every system, Arial tried first', ({ fallback }) => {
    const sources = [...appVue.matchAll(/@font-face\s*\{([^}]*)\}/g)]
      .map((face) => face[1] ?? '')
      .filter((face) => face.includes(`'${fallback}'`))
      .map((face) => [...face.matchAll(/local\('([^']+)'\)/g)].map((local) => local[1]));

    // The later face of a name is tried first.
    expect(sources).toEqual([
      ['Roboto', 'Roboto Regular', 'Roboto-Regular'],
      ['Arial', 'Liberation Sans', 'Arimo'],
    ]);
  });

  it.each(PAIRS)('names $fallback wherever $web is used', ({ web, fallback }) => {
    const stacks = [
      ...appVue.matchAll(/font-family:([^;}]+)[;}]/g),
      ...components.matchAll(/font-family:([^;}]+)[;}]/g),
    ]
      .map((m) => (m[1] ?? '').trim())
      .filter((stack) => new RegExp(`(^|[\\s'"(,])${web}([\\s'",)]|$)`).test(stack))
      .filter((stack) => !new RegExp(`^'?${web}( Fallback)?'?$`).test(stack));

    expect(stacks.length, `no stack uses ${web}`).toBeGreaterThan(0);
    for (const stack of stacks) {
      expect(stack, `stack without its fallback: ${stack}`).toContain(fallback);
    }
  });
});

