import { describe, expect, it } from 'vitest';
import { handleToDisplayName } from '../src/displayNames.ts';

describe('handleToDisplayName — a handle Bluesky lends is not a domain', () => {
  it('drops the whole lent suffix, not just its last label', () => {
    expect(handleToDisplayName('streetpress.bsky.social')).toBe('StreetPress');
  });

  it('names the outlets whose handle carries no domain of their own', () => {
    expect(handleToDisplayName('histoires-crepues.bsky.social')).toBe('Histoires crépues');
    expect(handleToDisplayName('lemediatv.bsky.social')).toBe('Le Média');
  });

  it('still trims an ordinary domain to its name', () => {
    expect(handleToDisplayName('bonpote.com')).toBe('bonpote');
  });
});
