import { describe, expect, it } from 'vitest';
import { listForEdition } from './editions';

// An address that names no list is read in the edition it was reached under.
// Without this the US edition fell back to the French media: /en-US answered
// 200 with an English heading over French publications, which is the one thing
// the edition prefix exists to prevent.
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

  // A reader of one edition is never shown another's list, so a query that
  // names one is read as naming nothing rather than carried across.
  it('falls back to its own default when the list belongs to the other edition', () => {
    expect(listForEdition('en-US', 'medias-societaires-coop-medias')).toBe('us-media');
    expect(listForEdition('fr-FR', 'us-media')).toBe('presse-francaise');
  });
});
