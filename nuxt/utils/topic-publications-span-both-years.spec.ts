import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Every list the review offers, and under each the subjects a reader can
// press. A subject's publications are the posts its region indexes.
const corpus = (
  name: string,
): { years: number[]; posts: { at: string }[]; lists: { list: string; regions: Record<string, number[]> }[] } =>
  JSON.parse(
    readFileSync(join(__dirname, `../server/assets/revue-de-l-annee/${name}`), 'utf8'),
  );

const yearsUnder = (posts: { at: string }[], region: number[]): Set<string> =>
  new Set(
    region
      .map((at) => posts[at])
      .filter((post): post is { at: string } => post !== undefined)
      .map((post) => String(post.at).slice(0, 4)),
  );

describe('the publications a subject carries', () => {
  for (const name of ['topic-map-publications.json', 'topic-map-publications.us.json']) {
    describe(name, () => {
      it('holds both of the years the review walks', () => {
        const { years } = corpus(name);
        expect(years.length, `${name} covers ${years.join(', ')}`).toBeGreaterThan(1);
      });

      // What the year filter is for. A subject whose posts are all of one
      // year would pass the filter whether it filtered or not, so a reading
      // test that happened to press one would assert nothing — which is the
      // precondition the browser test used to re-derive from the responses
      // it had sniffed, and raced with, on every run.
      it('spans more than one year under every subject of every list', () => {
        const { posts, lists } = corpus(name);
        const thin: string[] = [];

        for (const entry of lists) {
          for (const [subject, region] of Object.entries(entry.regions)) {
            const held = yearsUnder(posts, region);
            if (held.size < 2) thin.push(`${entry.list}/${subject} holds ${[...held].join(', ')}`);
          }
        }

        expect(thin, `subjects of a single year: ${thin.slice(0, 5).join('; ')}`).toEqual([]);
      });
    });
  }
});
