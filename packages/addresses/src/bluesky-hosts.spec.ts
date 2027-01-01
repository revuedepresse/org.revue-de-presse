import { describe, expect, it } from 'vitest';
import { PICTURE_HOST, VIDEO_HOST, isResizablePicture, pathOnHost, smallAvatar } from './bluesky-hosts';

describe('the hosts pictures come from', () => {
  it('reads the path of an address on the host alone', () => {
    expect(pathOnHost(PICTURE_HOST, `${PICTURE_HOST}/img/one`)).toBe('/img/one');
    expect(pathOnHost(PICTURE_HOST, `${PICTURE_HOST}.evil.example/img/one`)).toBeUndefined();
    expect(pathOnHost(PICTURE_HOST, `${VIDEO_HOST}/img/one`)).toBeUndefined();
  });

  it('resizes a post\'s picture and the still of a video, and nothing else', () => {
    expect(isResizablePicture(`${PICTURE_HOST}/img/feed_thumbnail/plain/did:plc:a/one`)).toBe(true);
    expect(isResizablePicture(`${VIDEO_HOST}/watch/did:plc:a/one/thumbnail.jpg`)).toBe(true);
    expect(isResizablePicture(`${VIDEO_HOST}/watch/did:plc:a/one/playlist.m3u8`)).toBe(false);
    expect(isResizablePicture(`${PICTURE_HOST}/img/avatar/plain/did:plc:a/one`)).toBe(false);
    expect(isResizablePicture('https://cdnxbsky.app/img/feed_thumbnail/one')).toBe(false);
  });

  it('takes the small copy of an account\'s picture alone', () => {
    expect(smallAvatar(`${PICTURE_HOST}/img/avatar/plain/a`)).toBe(`${PICTURE_HOST}/img/avatar_thumbnail/plain/a`);
    expect(smallAvatar('https://elsewhere.example/img/avatar/a')).toBe('https://elsewhere.example/img/avatar/a');
  });
});
