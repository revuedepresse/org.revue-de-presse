import { describe, expect, it, vi } from 'vitest';
import { addressToRead } from './kept-review';

const PATH = '/revue-de-l-annee-2026';
const DEFAULT = 'two-presses-presse-francaise-2026';
const OTHER = 'two-presses-medias-societaires-coop-medias-2026';

const asking = (over: Partial<Parameters<typeof addressToRead>[0]> = {}) => {
  const read = vi.fn(async () => false);

  return {
    read,
    answer: addressToRead({
      path: PATH,
      query: { onglet: 'sujets', liste: 'coop-medias' },
      offline: true,
      carried: [DEFAULT],
      read,
      ...over,
    }),
  };
};

describe('the list a review is read with when there is no network', () => {
  it('falls back to the list the kept page carries, and keeps the reading', async () => {
    expect(await asking().answer).toEqual({ onglet: 'sujets' });
  });

  it('leaves the address alone when the page carries that list', async () => {
    const { answer, read } = asking({ carried: [OTHER] });

    expect(await answer).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
  });

  it('leaves the address alone when the worker kept that list', async () => {
    expect(await asking({ read: async () => true }).answer).toBeUndefined();
  });

  it('never changes a reader’s list while there is a network', async () => {
    expect(await asking({ offline: false }).answer).toBeUndefined();
  });

  it('has nothing to fall back to where the page carries no other list', async () => {
    expect(await asking({ carried: [] }).answer).toBeUndefined();
  });

  it('concerns the review alone', async () => {
    expect(await asking({ path: '/2026-12-30' }).answer).toBeUndefined();
    expect(await asking({ query: { onglet: 'sujets' } }).answer).toBeUndefined();
  });
});
