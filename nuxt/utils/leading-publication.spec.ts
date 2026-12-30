import { describe, expect, it } from 'vitest';
import { leadingPublicationOf, excerptOf } from './leading-publication';
import type { PublicationRecord } from './topic-publications';

const post = (handle: string, reposts: number, text = `${handle} said something`): PublicationRecord => ({
  handle,
  text,
  at: '2026-06-01T10:00:00.000Z',
  likes: 0,
  reposts,
});

describe('the publication a view is named after', () => {
  it('takes the first, where a reading counts a single feed', () => {
    // The US edition reads one feed, so the feed's own order is the ranking
    // and the leading publication is the one at its head.
    const posts = [post('npr.org', 3), post('nytimes.com', 90)];

    expect(leadingPublicationOf(posts, { list: 'us' })?.handle).toBe('npr.org');
  });

  it('takes the most re-shared of the leading three, for the French reading', () => {
    // Two feeds are counted together there, so position alone says little:
    // among the three at the head, the one carried furthest is the subject.
    const posts = [post('lemonde.fr', 4), post('mediapart.fr', 11), post('humanite.fr', 7), post('vert.eco', 400)];

    expect(leadingPublicationOf(posts, { list: 'presse-francaise' })?.handle).toBe('mediapart.fr');
  });

  it('settles a tie by position, so the same view is named the same way twice', () => {
    const posts = [post('lemonde.fr', 11), post('mediapart.fr', 11)];

    expect(leadingPublicationOf(posts, { list: 'presse-francaise' })?.handle).toBe('lemonde.fr');
  });

  it('names nothing when the view shows nothing', () => {
    expect(leadingPublicationOf([], { list: 'us' })).toBeUndefined();
  });
});

describe('the excerpt a title carries', () => {
  it('keeps a short text whole', () => {
    expect(excerptOf(post('npr.org', 1, 'A short line.'))).toBe('A short line.');
  });

  it('cuts a long one at a word, and says it was cut', () => {
    const long = `${'mot '.repeat(60)}fin`;
    const excerpt = excerptOf(post('lemonde.fr', 1, long));

    expect(excerpt.length).toBeLessThanOrEqual(120);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt).not.toMatch(/ …$/);
  });

  it('reads as one line, whatever the post did with its own', () => {
    expect(excerptOf(post('npr.org', 1, 'One line\n\nand another'))).toBe('One line and another');
  });
});
