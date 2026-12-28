import { describe, expect, it } from 'vitest';
import { articlesPerRegion, outletsPerRegion } from './topic-map-counts';
import type { TopicPublicationsArtifact } from './topic-publications';

const record = (): TopicPublicationsArtifact => ({
  years: [2025, 2026],
  posts: [
    { handle: 'a.fr', text: 'à Gaza ce matin', at: '2026-02-01T08:00:00' },
    { handle: 'b.fr', text: 'en Cisjordanie, l’armée israélienne', at: '2026-03-01T08:00:00' },
    { handle: 'c.fr', text: 'des loups dans le Gaza du nord', at: '2025-04-01T08:00:00' },
    { handle: 'd.fr', text: 'le climatique du moment', at: '2026-05-01T08:00:00' },
  ] as TopicPublicationsArtifact['posts'],
  lists: [{ list: 'presse-francaise', regions: { 7: [0, 1, 2], 9: [3] } }],
});

describe('counting what a keyword holds', () => {
  it('counts the publications that say the keyword, not those filed beside them', () => {
    const counted = articlesPerRegion(record(), 'presse-francaise', [
      { id: 7, label: 'Gaza' },
      { id: 9, label: 'climat' },
    ]);

    // Three are filed under Gaza; two say the word, and the Cisjordanie one
    // — the same subject in another vocabulary — is not counted.
    expect(counted.get(7)?.articles, 'a keyword holds what says it').toBe(2);
    // "climatique" is not "climat".
    expect(counted.get(9)?.articles).toBe(0);
  });

  it('counts each year apart, so a year reads its own number', () => {
    const counted = articlesPerRegion(record(), 'presse-francaise', [{ id: 7, label: 'Gaza' }]);
    expect(counted.get(7)?.years).toEqual([
      { year: 2025, articles: 1 },
      { year: 2026, articles: 1 },
    ]);
  });

  it('takes any of a keyword’s words, however the label writes them', () => {
    const counted = articlesPerRegion(record(), 'presse-francaise', [{ id: 7, label: 'gaza / cisjordanie' }]);
    expect(counted.get(7)?.articles, 'one of the words is enough').toBe(3);
  });
});

describe('who carried a keyword, counted the way the keyword is counted', () => {
  it('tallies each title by the publications that say the word', () => {
    const outlets = outletsPerRegion(record(), 'presse-francaise', [{ id: 7, label: 'Gaza' }]);
    // b.fr is filed under Gaza and says none of its words, so it carries none.
    expect(outlets.get(7)).toEqual([
      { handle: 'a.fr', articles: 1, years: [{ year: 2026, articles: 1 }] },
      { handle: 'c.fr', articles: 1, years: [{ year: 2025, articles: 1 }] },
    ]);
  });

  it('splits a title’s tally by year, so a year decomposes its own cell', () => {
    const two = record();
    two.posts = [
      ...two.posts,
      { handle: 'a.fr', text: 'Gaza encore', at: '2025-06-01T08:00:00' },
    ] as TopicPublicationsArtifact['posts'];
    two.lists[0]!.regions[7] = [0, 1, 2, 4];

    const outlets = outletsPerRegion(two, 'presse-francaise', [{ id: 7, label: 'Gaza' }]);
    expect(outlets.get(7)?.[0]).toEqual({
      handle: 'a.fr',
      articles: 2,
      years: [
        { year: 2025, articles: 1 },
        { year: 2026, articles: 1 },
      ],
    });
  });

  it('orders the titles by what they carried, widest first', () => {
    const many = record();
    many.posts = [
      ...many.posts,
      { handle: 'c.fr', text: 'Gaza de nouveau', at: '2025-07-01T08:00:00' },
    ] as TopicPublicationsArtifact['posts'];
    many.lists[0]!.regions[7] = [0, 1, 2, 4];

    const outlets = outletsPerRegion(many, 'presse-francaise', [{ id: 7, label: 'Gaza' }]);
    expect(outlets.get(7)?.map((outlet) => outlet.handle)).toEqual(['c.fr', 'a.fr']);
  });
});
