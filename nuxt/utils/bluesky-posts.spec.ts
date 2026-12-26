import { describe, expect, it } from 'vitest';
import { bskyPostUrl } from './bluesky-posts';

describe('bskyPostUrl', () => {
  it('points at the post the record came from, on Bluesky itself', () => {
    expect(bskyPostUrl('at://did:plc:yvxxxti5p2msnfh5kmzwa5f7/app.bsky.feed.post/3ljjxvrzpxs2b')).toBe(
      'https://bsky.app/profile/did:plc:yvxxxti5p2msnfh5kmzwa5f7/post/3ljjxvrzpxs2b',
    );
  });

  it('reads a handle in the authority as readily as a did', () => {
    expect(bskyPostUrl('at://bonpote.com/app.bsky.feed.post/3abc')).toBe(
      'https://bsky.app/profile/bonpote.com/post/3abc',
    );
  });

  it('returns nothing for a record that carries no post id', () => {
    expect(bskyPostUrl(undefined)).toBeUndefined();
    expect(bskyPostUrl('')).toBeUndefined();
  });

  it('returns nothing for an id that is not a post', () => {
    expect(bskyPostUrl('at://did:plc:x/app.bsky.actor.profile/self')).toBeUndefined();
    expect(bskyPostUrl('https://example.org/x')).toBeUndefined();
    expect(bskyPostUrl('at://did:plc:x/app.bsky.feed.post/')).toBeUndefined();
  });

  it('refuses an id whose parts would break out of the address', () => {
    expect(bskyPostUrl('at://did:plc:x/app.bsky.feed.post/../../evil')).toBeUndefined();
    expect(bskyPostUrl('at://evil.example/path?x=1/app.bsky.feed.post/3abc')).toBeUndefined();
  });
});
