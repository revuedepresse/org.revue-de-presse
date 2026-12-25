import { describe, expect, it } from 'vitest';
import { listForEdition } from './editions';

describe('the list an edition reads when its address names none', () => {
  it('reads the US list under the US edition', () => {
    expect(listForEdition('en-US', undefined)).toBe('us-media');
  });

  it('reads the French media under the French edition', () => {
    expect(listForEdition('fr-FR', undefined)).toBe('presse-francaise');
  });

  it('honours a list the address does name, within the edition', () => {
    expect(listForEdition('fr-FR', 'medias-societaires-coop-medias'))
      .toBe('medias-societaires-coop-medias');
  });

  it('falls back to its own default when the list belongs to the other edition', () => {
    expect(listForEdition('en-US', 'medias-societaires-coop-medias')).toBe('us-media');
    expect(listForEdition('fr-FR', 'us-media')).toBe('presse-francaise');
  });
});
