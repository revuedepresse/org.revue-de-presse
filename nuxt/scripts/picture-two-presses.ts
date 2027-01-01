// Give the chronology the pictures recorded with the map's publications.
//
//   pnpm exec tsx scripts/picture-two-presses.ts
//
// To run after backfill-post-media.ts or blur-post-media.ts. Rebuilding the
// review does the same by itself.

import { readFileSync, writeFileSync } from 'node:fs';
import { withPictures, type TwoPressesArtifact } from '../utils/two-presses-artifact';
import { publicationsIn, twoPressesFile } from './publications-file';

for (const edition of [undefined, 'us']) {
  const at = twoPressesFile(edition);
  const held: TwoPressesArtifact = JSON.parse(readFileSync(at, 'utf8'));
  const pictured = withPictures(held, publicationsIn(edition));

  writeFileSync(at, JSON.stringify(pictured));

  const articles = [...pictured.weeks, ...pictured.months].flatMap(({ sides }) =>
    sides.flatMap((side) => side.articles),
  );
  const shown = articles.filter(({ media }) => media !== undefined).length;
  console.log(`${edition ?? 'fr'}: ${shown} of ${articles.length} articles carry a picture`);
}
