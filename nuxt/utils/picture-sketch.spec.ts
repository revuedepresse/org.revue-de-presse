import { describe, expect, it } from 'vitest';
import { sketchAddress, sketchSvg } from './picture-sketch';

// A blue ground, a wide white ellipse, then a red one turned a quarter.
const CODE = '100fhhza0fffo5a4if00';

describe('a sketch', () => {
  it('draws its ground, then its ellipses, the first lowest', () => {
    const svg = sketchSvg(CODE) ?? '';

    expect(svg).toContain("<path fill='#00f' d='M0 0h35v35H0z'/>");
    expect([...svg.matchAll(/<ellipse[^>]*>/g)].map(([ellipse]) => ellipse)).toEqual([
      "<ellipse rx='35' ry='10' fill='#fff' transform='translate(17 17)rotate(0)'/>",
      "<ellipse rx='10' ry='4' fill='#f00' transform='translate(24 5)rotate(90)'/>",
    ]);
  });

  it('has an address that stays whole inside an unquoted CSS url()', () => {
    const address = sketchAddress(CODE) ?? '';

    expect(address).toMatch(/^data:image\/svg\+xml,[^\s"'()<>#]+$/);
    expect(decodeURIComponent(address.slice('data:image/svg+xml,'.length))).toBe(sketchSvg(CODE));
  });

  it.each([
    ['nothing', undefined],
    ['another version', '200f'],
    ['half an ellipse', '100fhhz'],
    ['a line more', '100f\n'],
    ['markup', "100f'/><a/>"],
    ['more ellipses than any sketch has', `100f${'hhza0fff'.repeat(33)}`],
  ])('is not drawn from %s', (_, code) => {
    expect(sketchAddress(code)).toBeUndefined();
  });
});
