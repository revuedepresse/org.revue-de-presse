import { describe, expect, it } from 'vitest';
import { articlesPerRegion } from './topic-map-counts';
import type { TopicPublicationsArtifact } from './topic-publications';

const record = (): TopicPublicationsArtifact => ({
  years: [2025, 2026],
  posts: [
    { handle: 'a.fr', text: 'à Gaza ce matin', at: '2026-02-01T08:00:00' },
    { handle: 'b.fr', text: 'en Cisjordanie, l’armée israélienne', at: '2026-03-01T08:00:00' },
    { handle: 'c.fr', text: 'des loups dans le Gaza du nord', at: '2025-04-01T08:00:00' },
    { handle: 'd.fr', text: 'le climatique du moment', at: '2026-05-01T08:00:00' },
  ] as TopicPublicationsArtifact['posts'],
  lists: [{ list: 'fr', regions: { 7: [0, 1, 2], 9: [3] } }],
});

describe('counting what a keyword holds', () => {
  it('counts the publications that say the keyword, not those filed beside them', () => {
    const counted = articlesPerRegion(record(), 'fr', [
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
    const counted = articlesPerRegion(record(), 'fr', [{ id: 7, label: 'Gaza' }]);
    expect(counted.get(7)?.years).toEqual([
      { year: 2025, articles: 1 },
      { year: 2026, articles: 1 },
    ]);
  });

  it('takes any of a keyword’s words, however the label writes them', () => {
    const counted = articlesPerRegion(record(), 'fr', [{ id: 7, label: 'gaza / cisjordanie' }]);
    expect(counted.get(7)?.articles, 'one of the words is enough').toBe(3);
  });
});
