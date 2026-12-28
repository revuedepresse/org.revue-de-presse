// The row of controls was laid out before its choices were in it: 13 pixels
// tall, then 35 once they arrived, and everything below it moved down. A
// bar that keeps its height whether or not it holds choices yet cannot do
// that, whatever order the page arrives in.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const components = readFileSync(new URL('../../src/styles/components.css', import.meta.url), 'utf8');

const ruleFor = (selector: string): string => {
  const at = components.indexOf(`${selector} {`);
  expect(at, `no rule for ${selector}`).toBeGreaterThan(-1);
  return components.slice(at, components.indexOf('}', at));
};

describe('the bar of choices holds its place while the page arrives', () => {
  it('reserves the height of one choice before it holds any', () => {
    const bar = ruleFor('.rdp-choice-bar');

    expect(bar, 'the bar reserves no height').toMatch(/min-block-size:/);
  });

  it('reserves it from the choice’s own measurements, not a number typed in', () => {
    const bar = ruleFor('.rdp-choice-bar');
    const reserved = [...bar.matchAll(/min-block-size:\s*([^;]+);/g)].map((m) => m[1]!.trim());

    expect(reserved.length, 'one fallback and one measured').toBeGreaterThanOrEqual(2);
    expect(
      reserved.at(-1),
      'the height a browser with lh units uses is derived from the line and the padding',
    ).toMatch(/calc\(.*1lh.*\)/);
  });

  it('keeps the choice’s padding and the bar’s reservation in step', () => {
    // The selector is written more than once; the padding is stated once.
    const padding = [...components.matchAll(/\.rdp-choice-bar__choice \{[^}]*?padding:\s*([0-9.]+)rem/g)]
      .map((found) => found[1]!)
      .at(0);
    expect(padding, 'the choice states its vertical padding').toBeDefined();

    const bar = ruleFor('.rdp-choice-bar');
    expect(
      bar,
      `the reservation must carry twice the choice's ${padding}rem padding`,
    ).toContain(`${Number(padding) * 2}rem`);
  });
});
