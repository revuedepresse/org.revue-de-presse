import { describe, expect, it } from 'vitest';
import { TOPIC_LABELS, classifyPost, normalizeTopicText } from './topics';

describe('normalizeTopicText', () => {
  it('folds the accents the snapshots are inconsistent about', () => {
    expect(normalizeTopicText('Élysée')).toBe('elysee');
    expect(normalizeTopicText('CONDAMNÉ')).toBe('condamne');
  });
});

describe('classifyPost', () => {
  it('does not match a keyword inside a longer word', () => {
    expect(classifyPost('la politique du jour', { Europe: { keywords: ['ue'] } })).toEqual([]);
    expect(classifyPost('il est presque parti', { Europe: { keywords: ['ue'] } })).toEqual([]);
    expect(classifyPost('un article de départ', { Art: { keywords: ['art'] } })).toEqual([]);
  });

  it('matches a keyword standing as its own word', () => {
    expect(classifyPost("l'UE a décidé", { Europe: { keywords: ['ue'] } })).toEqual(['Europe']);
  });

  it('matches across accents, which the snapshots are inconsistent about', () => {
    expect(classifyPost('la Commission europeenne', { E: { keywords: ['européenne'] } })).toEqual([
      'E',
    ]);
  });

  it('matches a multi-word keyword', () => {
    expect(classifyPost('une mise en examen', { J: { keywords: ['mise en examen'] } })).toEqual([
      'J',
    ]);
  });

  it('returns every matching topic, not the first', () => {
    const config = { A: { keywords: ['gaza'] }, B: { keywords: ['proces'] } };
    expect(classifyPost('procès sur Gaza', config).sort()).toEqual(['A', 'B']);
  });

  it('returns nothing for text with no keyword in it', () => {
    expect(classifyPost('rien de particulier', { A: { keywords: ['gaza'] } })).toEqual([]);
  });

  it('returns nothing for empty text', () => {
    expect(classifyPost('', { A: { keywords: ['gaza'] } })).toEqual([]);
  });
});

describe('TOPIC_LABELS', () => {
  it('carries 22 topics and no Autres', () => {
    expect(TOPIC_LABELS).toHaveLength(22);
    expect(TOPIC_LABELS).not.toContain('Autres');
  });

  it('classifies real French copy against the shipped config', () => {
    // The shipped config must actually fire: a config whose keywords never
    // match is indistinguishable from no classifier at all.
    expect(classifyPost('Le procès en appel du dirigeant').length).toBeGreaterThan(0);
  });
});
