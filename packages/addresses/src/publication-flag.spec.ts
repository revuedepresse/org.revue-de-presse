import { describe, expect, it } from 'vitest';
import { publishedLists, isPublished } from './editions';

describe('an edition stays hidden until it is ready', () => {
  it('leaves the US list out while the flag is off', () => {
    const ids = publishedLists(false).map((list) => list.id);
    expect(ids).not.toContain('us-media');
    expect(ids).toEqual(['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias']);
  });

  it('includes it once the flag is on', () => {
    expect(publishedLists(true).map((list) => list.id)).toContain('us-media');
  });

  it('never hides a French list, whatever the flag says', () => {
    expect(isPublished('presse-francaise', false)).toBe(true);
    expect(isPublished('medias-societaires-coop-medias', false)).toBe(true);
  });

  it('answers for the US list according to the flag', () => {
    expect(isPublished('us-media', false)).toBe(false);
    expect(isPublished('us-media', true)).toBe(true);
  });
});
