import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { TopicPublicationsArtifact } from '../../../../utils/topic-publications';
import { publicationsOfRegions } from '../../../../utils/topic-publications-view-model';
import type { PublisherListId } from '../../../../utils/publisher-lists';

type Drawn = {
  lists: { list: PublisherListId; map: { outlets: { handle: string; regions: number[] }[] } }[];
};

const read = <T,>(name: string): T =>
  JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../../../assets/revue-de-l-annee/${name}.json`, import.meta.url)),
      'utf8',
    ),
  );

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
const { MAX_SUBJECTS_PER_REQUEST, MAX_POSTS_PER_ANSWER } = await import('./publications.get');

// Past either bound a reader is refused, or shown a list cut short with
// nothing saying so.
describe.each([
  ['topic-map', 'topic-map-publications'],
  ['topic-map.us', 'topic-map-publications.us'],
])('the widest reading %s offers', (map, publications) => {
  const posts = read<TopicPublicationsArtifact>(publications);

  it.each(read<Drawn>(map).lists.map(({ list, map: { outlets } }) => ({ list, outlets })))(
    'fits in one answer for $list',
    ({ list, outlets }) => {
      const subjects = Math.max(...outlets.map(({ regions }) => regions.length));
      const most = Math.max(
        ...outlets.map(({ regions }) => publicationsOfRegions(posts, list, regions).length),
      );

      expect(subjects).toBeGreaterThan(0);
      expect(subjects).toBeLessThanOrEqual(MAX_SUBJECTS_PER_REQUEST);
      expect(most).toBeGreaterThan(0);
      expect(most).toBeLessThanOrEqual(MAX_POSTS_PER_ANSWER);
    },
  );
});
