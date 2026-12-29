// The avatar holds two children: the initial letter, which is what a reader
// sees until the picture arrives, and the picture itself. They occupy the
// same place — one covers the other. Laid out in sequence instead, inside a
// circle that hides its overflow, the letter takes the top of the circle and
// the picture is pushed below it, so every avatar shows a band of letter and
// a sliver of face.

import { describe, expect, it } from 'vitest';
import { styleSheet } from './_styles';

const ruleFor = (selector: string): string => {
  const sheet = styleSheet();
  const at = sheet.indexOf(`${selector} {`);
  expect(at, `no rule for ${selector}`).toBeGreaterThan(-1);
  return sheet.slice(at, sheet.indexOf('}', at));
};

describe('the avatar and the letter it covers', () => {
  it('lays its children in one place rather than one after another', () => {
    const avatar = ruleFor('.rdp-bsky-post__avatar');
    expect(avatar).toContain('grid');
    expect(avatar).not.toContain('inline-block');
  });

  it('puts every child in that same place', () => {
    expect(ruleFor('.rdp-bsky-post__avatar > *')).toContain('grid-area: 1 / 1');
  });

  it('still fills the circle with the picture', () => {
    expect(ruleFor('.rdp-bsky-post__avatar img')).toContain('object-fit: cover');
  });
});
