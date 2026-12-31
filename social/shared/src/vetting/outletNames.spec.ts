import { describe, expect, it } from 'vitest';

import { usernamesIn } from './evidence.ts';
import { namesTheSameOutlet } from './judge.ts';
import { TIKTOK } from './platforms.ts';

describe('the name an account answers to', () => {
  it.each([
    ['NBC News', 'nbcnews.com'],
    ['WIRED.COM', 'wired.com'],
    ['Wall Street Journal', 'wsj.com'],
    ['Telerama', 'telerama.bsky.social'],
    ['franceinfo', 'francetvinfo.fr'],
    ['L’Équipe', 'lequipe.fr'],
    ['Mediapart 🗞️', 'mediapart.fr'],
    ['CNN Official', 'cnn.com'],
  ])('%s is the outlet of %s', (name, handle) => {
    expect(namesTheSameOutlet(name, handle)).toBe(true);
  });

  it.each([
    ['Le', 'lemonde.fr'],
    ['monde', 'monde-diplomatique.fr'],
    ['Le Monde Afrique', 'lemonde.fr'],
    ['voxeurop', 'vox.com'],
    ['France', 'franceculture.fr'],
    ['The', 'thehill.com'],
    ['I love NPR parody', 'npr.org'],
    ['', 'npr.org'],
  ])('%s is not the outlet of %s', (name, handle) => {
    expect(namesTheSameOutlet(name, handle)).toBe(false);
  });
});

describe('a TikTok link', () => {
  it('to a video claims nothing about its author', () => {
    const page =
      '<a href="https://www.tiktok.com/@someone/video/7301">x</a>' +
      '"https://www.tiktok.com/@other\\/video\\/7302"';
    expect(usernamesIn(page, TIKTOK)).toEqual([]);
  });

  it('to a profile still counts, whatever follows it', () => {
    const page =
      '<a href="https://www.tiktok.com/@npr?lang=en">x</a><a href="https://tiktok.com/@cnn/">y</a>';
    expect(usernamesIn(page, TIKTOK)).toEqual(['npr', 'cnn']);
  });
});
