import { describe, expect, it } from 'vitest';
import { listsForLocale } from './editions';

describe('an edition offers its own lists, not another edition\'s', () => {
  it('offers only the US list in the US edition', () => {
    const ids = listsForLocale('en-US', true).map((l) => l.id);
    expect(ids).toEqual(['us-media']);
  });

  it('offers the French lists in the French edition, and never the US one', () => {
    const ids = listsForLocale('fr-FR', true).map((l) => l.id);
    expect(ids).toContain('presse-francaise');
    expect(ids).not.toContain('us-media');
  });

  it('offers nothing of an unpublished edition', () => {
    expect(listsForLocale('en-US', false)).toEqual([]);
  });

  it('leaves the French edition untouched when the US one is hidden', () => {
    expect(listsForLocale('fr-FR', false).map((l) => l.id))
      .toEqual(listsForLocale('fr-FR', true).map((l) => l.id));
  });
});
