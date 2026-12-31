// The record stores a post's address by the publisher's DID, which is the
// identifier that survives a rename. Bluesky's own web client answered one
// of those with a 404 while the post was live and the handle form opened
// it, so the link a reader presses is written with the handle we hold and
// the DID is kept for the publisher we cannot name.

import { describe, expect, it } from 'vitest';
import { postPermalink } from '../../src/utils/post-permalink';

describe('the address under a post’s timestamp', () => {
  it('names the publisher by its handle, not by its DID', () => {
    expect(
      postPermalink(
        'https://bsky.app/profile/did:plc:f6avy7jkujdhusski5n64joj/post/3mtedd3t66k2f',
        'axios.com',
      ),
    ).toBe('https://bsky.app/profile/axios.com/post/3mtedd3t66k2f');
  });

  it('leaves an address that already names a handle alone', () => {
    const named = 'https://bsky.app/profile/axios.com/post/3mtedd3t66k2f';
    expect(postPermalink(named, 'axios.com')).toBe(named);
  });

  it('keeps the DID when no handle is known, rather than writing a broken link', () => {
    const byDid = 'https://bsky.app/profile/did:plc:f6avy7jkujdhusski5n64joj/post/3mtedd3t66k2f';
    expect(postPermalink(byDid, undefined)).toBe(byDid);
    expect(postPermalink(byDid, '')).toBe(byDid);
  });

  it('falls back to the publisher’s page when there is no post address', () => {
    expect(postPermalink(undefined, 'axios.com')).toBe('https://bsky.app/profile/axios.com');
  });

  it('leaves an address somewhere other than Bluesky alone', () => {
    const elsewhere = 'https://example.org/did:plc:x/post/abc';
    expect(postPermalink(elsewhere, 'axios.com')).toBe(elsewhere);
  });
});

describe('an address no reader should be sent to', () => {
  it('gives way to the publisher’s page', () => {
    expect(postPermalink('javascript:alert(1)', 'axios.com')).toBe(
      'https://bsky.app/profile/axios.com',
    );
    expect(postPermalink('', 'axios.com')).toBe('https://bsky.app/profile/axios.com');
  });

  it('is not a page of our own, which a quote links to', () => {
    const day = '/2026-11-05/actualites-du-jeudi-5-novembre-2026';
    expect(postPermalink(day, 'axios.com')).toBe(day);
    expect(postPermalink('//evil.example/x', 'axios.com')).toBe(
      'https://bsky.app/profile/axios.com',
    );
  });
});
