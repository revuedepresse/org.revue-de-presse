import { describe, expect, it } from 'vitest';
import { publicationsIn, twoPressesFile } from '../scripts/publications-file';
import { readFileSync } from 'node:fs';
import { bskyPostUrl } from './bluesky-posts';
import type { TwoPressesArtifact } from './two-presses-artifact';

// The chronology and the map show the same posts from two files. A picture
// recorded in one and not the other is a card that differs between two tabs.
describe.each([undefined, 'us'])('the pictures of the review (%s)', (edition) => {
  const publications = publicationsIn(edition);
  const held: TwoPressesArtifact = JSON.parse(readFileSync(twoPressesFile(edition), 'utf8'));
  const articles = [...held.weeks, ...held.months].flatMap(({ sides }) =>
    sides.flatMap((side) => side.articles),
  );

  it('are the same on the chronology as on the map', () => {
    const recorded = new Map(publications.map(({ url, media }) => [url, media]));

    for (const { uri, media } of articles) {
      expect(media, `${uri}: run scripts/picture-two-presses.ts`).toEqual(
        recorded.get(bskyPostUrl(uri)),
      );
    }
  });

  it('are there for most of the posts', () => {
    const pictured = articles.filter(({ media }) => media !== undefined);

    expect(pictured.length).toBeGreaterThan(articles.length / 2);
  });
});
