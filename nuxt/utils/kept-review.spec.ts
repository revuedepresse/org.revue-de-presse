import { describe, expect, it, vi } from 'vitest';
import { addressToRead } from './kept-review';

const REVIEW = '/fr-FR/revue-de-l-annee-2026';
const COOP = `${REVIEW}/medias-societaires-coop-medias`;
const DEFAULT = 'two-presses-presse-francaise-2026';
const OTHER = 'two-presses-medias-societaires-coop-medias-2026';

const asking = (over: Partial<Parameters<typeof addressToRead>[0]> = {}) => {
  const read = vi.fn(async () => false);

  return {
    read,
    answer: addressToRead({
      path: `${COOP}/sujets`,
      query: {},
      shown: REVIEW,
      offline: true,
      carried: [DEFAULT],
      read,
      ...over,
    }),
  };
};

describe('where a review is read when there is no network', () => {
  it('falls back to the list the kept page carries, and keeps the view', async () => {
    expect(await asking().answer).toBe(`${REVIEW}/sujets`);
    expect(await asking({ path: `${COOP}/carte/mois/2026-01/mot-clef/Macron` }).answer).toBe(
      `${REVIEW}/carte/mois/2026-01/mot-clef/Macron`,
    );
  });

  it('opens the view asked for on the page kept for another', async () => {
    const { answer, read } = asking({ path: `${REVIEW}/carte` });

    expect(await answer).toBe(`${REVIEW}/carte`);
    expect(read).not.toHaveBeenCalled();
  });

  it('reads an address in the retired spelling', async () => {
    expect(await asking({ path: REVIEW, query: { onglet: 'sujets', liste: 'coop-medias' } }).answer).toBe(
      `${REVIEW}/sujets`,
    );
  });

  it('keeps the list when the page carries it, or the worker kept it', async () => {
    expect(await asking({ carried: [OTHER] }).answer).toBe(`${COOP}/sujets`);
    expect(await asking({ read: async () => true }).answer).toBe(`${COOP}/sujets`);
  });

  it('leaves the page alone when it is the one asked for', async () => {
    expect(await asking({ path: REVIEW }).answer).toBeUndefined();
  });

  it('changes nothing while there is a network', async () => {
    expect(await asking({ offline: false }).answer).toBeUndefined();
  });

  it('has nothing to fall back to where the page carries no review of that year', async () => {
    expect(await asking({ carried: [] }).answer).toBeUndefined();
    expect(await asking({ path: '/fr-FR/revue-de-l-annee-2025/carte' }).answer).toBeUndefined();
  });

  it('concerns the review alone', async () => {
    expect(await asking({ path: '/2026-12-30' }).answer).toBeUndefined();
  });
});
