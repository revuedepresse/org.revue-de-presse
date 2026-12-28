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

  it('reserves it in a unit the font cannot move', () => {
    const bar = ruleFor('.rdp-choice-bar');
    const reserved = [...bar.matchAll(/min-block-size:\s*([^;]+);/g)].map((m) => m[1]!.trim());

    expect(reserved, 'one reservation, not a cascade of guesses').toHaveLength(1);
    // lh, em and ex answer to the font in force. A choice sets no
    // line-height, so they are measured against the fallback face and then
    // against Roboto when it lands: the reservation would itself become the
    // reflow it exists to prevent, which is what it did — the timeline's
    // shift went from under its 0.006 budget to 0.0361.
    expect(reserved[0], 'the reservation must not answer to the font').not.toMatch(/\d(lh|em|ex|ch)\b/);
    expect(reserved[0], 'stated in rem, which answers to the root size alone').toMatch(/^[0-9.]+rem$/);
  });

  it('reserves at least the height a choice occupies', () => {
    const bar = ruleFor('.rdp-choice-bar');
    const reserved = Number(/min-block-size:\s*([0-9.]+)rem/.exec(bar)?.[1]);

    // Measured in a browser: 33.19px, which is 2.074rem at the root size.
    expect(reserved, 'a reservation under the real height still lets it grow').toBeGreaterThanOrEqual(2.075);
    expect(reserved, 'and well over it is dead space on every page').toBeLessThan(2.5);
  });

  it('reserves two rows where the bar of three wraps to two', () => {
    const wrapped = ruleFor('.rdp-topic-map__controls > .rdp-choice-bar');
    const one = Number(/min-block-size:\s*([0-9.]+)rem/.exec(ruleFor('.rdp-choice-bar'))?.[1]);
    const two = Number(/min-block-size:\s*([0-9.]+)rem/.exec(wrapped)?.[1]);

    expect(two, 'the wrapped picker reserves no height').toBeGreaterThan(0);
    expect(two, 'two rows is twice one, near enough').toBeGreaterThanOrEqual(one * 2);
    expect(wrapped, 'and in the same font-proof unit').not.toMatch(/\d(lh|em|ex|ch)\b/);
  });
});
