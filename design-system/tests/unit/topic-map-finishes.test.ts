import { describe, expect, it } from 'vitest';
import {
  FINISHES,
  FINISHES_BY_DEFAULT,
  finishesAsText,
  finishesFromText,
  type Finish,
} from '../../src/utils/topic-map-finishes';

describe('the finishes a reader may apply to the map', () => {
  it('offers each one by a name of its own', () => {
    expect(new Set(FINISHES).size).toBe(FINISHES.length);
    expect(FINISHES.length).toBeGreaterThan(1);
  });

  it('starts with every one applied but the tint that hides a family', () => {
    expect([...FINISHES_BY_DEFAULT].toSorted()).toEqual(
      [...FINISHES].filter((one) => one !== 'volume').toSorted(),
    );
  });

  it('writes a choice as text an address can carry', () => {
    expect(finishesAsText(new Set(['ties', 'rings'] as Finish[]))).toBe('anneaux,liens');
  });

  it('reads that text back as the same choice', () => {
    const chosen = new Set<Finish>(['ties', 'labels']);

    expect(finishesFromText(finishesAsText(chosen))).toEqual(chosen);
  });

  it('says none were chosen, which is not the same as saying nothing', () => {
    // An address that carries an empty choice means "every finish off", and
    // must not be read as "the reader expressed nothing".
    expect(finishesFromText('aucun')).toEqual(new Set());
    expect(finishesFromText(undefined)).toEqual(FINISHES_BY_DEFAULT);
  });

  it('ignores a name it does not know rather than refusing the rest', () => {
    expect(finishesFromText('liens,inventé')).toEqual(new Set(['ties']));
  });
});

describe('what is on before a reader chooses', () => {
  it('leaves off the one finish that paints over what a colour means', () => {
    // A circle's wash says which family its subject belongs to, and the
    // legend beside it says so. Tinting by volume replaces that wash, and
    // the size already carries the volume, so it is offered, not assumed.
    expect(FINISHES_BY_DEFAULT.has('volume')).toBe(false);
  });

  it('still offers every finish, including the one left off', () => {
    expect(FINISHES).toContain('volume');
    expect([...FINISHES_BY_DEFAULT].every((one) => FINISHES.includes(one))).toBe(true);
  });
});
