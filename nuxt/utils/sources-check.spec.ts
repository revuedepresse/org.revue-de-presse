import { describe, expect, it } from 'vitest';
import { movedSince } from './sources-check';

const listed = [{ handle: 'outlet.bsky.social', picture: 'did:plc:a/one' }];

describe('what moved on the network since the sources were listed', () => {
  it('finds nothing where nothing moved', () => {
    expect(movedSince(listed, new Map([['did:plc:a', { handle: 'outlet.bsky.social', avatar: 'did:plc:a/one' }]])))
      .toEqual({ renamed: [], repictured: [], missing: [] });
  });

  it('follows an account through a new handle and a new picture', () => {
    expect(movedSince(listed, new Map([['did:plc:a', { handle: 'outlet.fr', avatar: 'did:plc:a/two' }]]))).toEqual({
      renamed: [{ from: 'outlet.bsky.social', to: 'outlet.fr' }],
      repictured: [{ handle: 'outlet.bsky.social', from: 'did:plc:a/one', to: 'did:plc:a/two' }],
      missing: [],
    });
  });

  it('keeps the picture of an account that shows none', () => {
    expect(movedSince(listed, new Map([['did:plc:a', { handle: 'outlet.bsky.social' }]])).repictured).toEqual([]);
  });

  it('names an account the network no longer knows', () => {
    expect(movedSince(listed, new Map()).missing).toEqual(['outlet.bsky.social']);
  });
});
