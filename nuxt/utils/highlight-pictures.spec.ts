import { describe, expect, it } from 'vitest';
import { illustrationsOfStatus } from './highlight-pictures';

describe('the pictures a highlight carries', () => {
  it('names the small one as the card asks for it, and keeps the large one', () => {
    expect(
      illustrationsOfStatus({
        illustrations: [
          {
            thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:a/one',
            full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:a/one',
            alt: 'une photo',
            kind: 'picture',
            width: 1000,
            height: 666,
          },
        ],
      }),
    ).toEqual([
      {
        src: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:a/one',
        full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:a/one',
        alt: 'une photo',
        kind: 'picture',
        width: 1000,
        height: 666,
      },
    ]);
  });

  // The card reserves the room a picture needs from its proportions; one
  // that states none must not arrive carrying empty ones, or the card
  // reserves a box of nothing and the page jumps when the picture lands.
  it('leaves the proportions out rather than carrying empty ones', () => {
    const seen = illustrationsOfStatus({
      illustrations: [
        {
          thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:b/link',
          full: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:b/link',
          alt: '',
          kind: 'link',
        },
      ],
    });

    expect(seen?.[0]).not.toHaveProperty('width');
    expect(seen?.[0]).not.toHaveProperty('height');
    expect(seen?.[0]?.kind).toBe('link');
  });

  it('says nothing where a post showed nothing, so the card draws no box', () => {
    expect(illustrationsOfStatus({ illustrations: [] })).toBeUndefined();
    expect(illustrationsOfStatus({})).toBeUndefined();
  });

  it('refuses an address that is not one a picture is served from', () => {
    expect(
      illustrationsOfStatus({
        illustrations: [{ thumb: 'javascript:alert(1)', full: 'x', alt: '', kind: 'picture' }],
      }),
    ).toBeUndefined();
  });

  it('refuses a picture of any host but the one that serves them', () => {
    const at = (thumb: string, full = thumb) =>
      illustrationsOfStatus({ illustrations: [{ thumb, full, alt: '', kind: 'picture' }] });
    const served = 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:a/one@jpeg';

    expect(at('https://evil.example/one.jpg')).toBeUndefined();
    expect(at('https://cdn.bsky.app.evil.example/one.jpg')).toBeUndefined();
    expect(at('http://cdn.bsky.app/img/one')).toBeUndefined();
    expect(at('https://cdn.bsky.app:8443/img/one')).toBeUndefined();
    expect(at(served, 'https://evil.example/one.jpg')?.[0]?.full).toBe(served);
  });

  it('takes the still of a video, and offers it smaller', () => {
    const thumb = 'https://video.bsky.app/watch/did:plc:a/video/thumbnail.jpg';
    const illustrations = [{ thumb, full: thumb, alt: '', kind: 'picture', width: 1080, height: 1920 }];

    expect(illustrationsOfStatus({ illustrations })).toEqual([
      { src: thumb, full: thumb, alt: '', kind: 'picture', width: 1080, height: 1920 },
    ]);
    expect(illustrationsOfStatus({ illustrations }, '', true)?.[0]?.srcset).toContain(
      `/.netlify/images?url=${encodeURIComponent(thumb)}&w=400`,
    );
  });

  it('takes our own copies from where they are said to be served', () => {
    const illustrations = [{ thumb: 'https://pictures.example/a/one.jpg', alt: '', kind: 'picture' }];

    expect(illustrationsOfStatus({ illustrations }, 'https://pictures.example/a')).toHaveLength(1);
    expect(illustrationsOfStatus({ illustrations }, 'https://elsewhere.example')).toBeUndefined();
    expect(illustrationsOfStatus({ illustrations }, '')).toBeUndefined();
  });

  it('offers smaller copies where the host makes them, of the network\'s pictures alone', () => {
    const thumb = 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:a/one';
    const own = 'https://pictures.example/a/one.webp';
    const illustrations = [{ thumb }, { thumb: own }];

    expect(illustrationsOfStatus({ illustrations }, 'https://pictures.example')?.[0]).not.toHaveProperty('srcset');
    const [first, second] = illustrationsOfStatus({ illustrations }, 'https://pictures.example', true) ?? [];
    expect(first?.srcset).toContain(`/.netlify/images?url=${encodeURIComponent(thumb)}&w=400&fm=avif&q=50 400w, `);
    expect(first?.srcset).toContain('&w=1000&fm=avif&q=50 1000w');
    expect(first?.srcset, 'the original is only the fallback').not.toContain(`${thumb} `);
    expect(second).not.toHaveProperty('srcset');
  });

  it('shows the sketch sent with a picture while that picture arrives', () => {
    const thumb = 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:a/one';
    const [sketched, strange, plain] =
      illustrationsOfStatus({
        illustrations: [{ thumb, sketch: '100f' }, { thumb, sketch: 'url(x)' }, { thumb }],
      }) ?? [];

    expect(sketched?.blur).toMatch(/^data:image\/svg\+xml,/);
    expect(strange).not.toHaveProperty('blur');
    expect(plain).not.toHaveProperty('blur');
  });
});
