import { describe, expect, it } from 'vitest';
import { sourcesOf } from '../../../design-system/src/utils/sources.ts';
import { handleToDisplayName, handleToMatchingName, knownDisplayName } from '../src/displayNames.ts';

describe('handleToDisplayName — a handle Bluesky lends is not a domain', () => {
  it('drops the whole lent suffix, not just its last label', () => {
    expect(handleToDisplayName('streetpress.bsky.social')).toBe('StreetPress');
  });

  it('names the outlets whose handle carries no domain of their own', () => {
    expect(handleToDisplayName('histoires-crepues.bsky.social')).toBe('Histoires crépues');
    expect(handleToDisplayName('lemediatv.bsky.social')).toBe('Le Média');
  });

  it('still trims an ordinary domain to its name', () => {
    expect(handleToDisplayName('unlisted-outlet.com')).toBe('unlisted-outlet');
  });
});

describe('the outlets the publisher lists name', () => {
  const handles = ['presse-francaise', 'medias-societaires-coop-medias', 'us']
    .flatMap((list) => sourcesOf(list).roster.map((row) => row.handle));

  it('gives every one of them a written name, never its handle', () => {
    expect(handles.length).toBeGreaterThan(90);
    expect(handles.filter((handle) => knownDisplayName(handle) === undefined)).toEqual([]);
  });

  it('writes the article and the accents the outlet does', () => {
    expect(handleToDisplayName('lecanardenchaine.fr')).toBe('Le Canard enchaîné');
    expect(handleToDisplayName('humanite.fr')).toBe('L’Humanité');
    expect(handleToDisplayName('franceinfo.fr')).toBe('franceinfo');
    expect(handleToDisplayName('alternatives-economiques.fr')).toBe('Alternatives économiques');
    expect(handleToDisplayName('blast-info.fr')).toBe('Blast le souffle de l’info');
  });

  it('calls an outlet by its present name under the handle it used before', () => {
    expect(handleToDisplayName('integrale.fr')).toBe('L’Intégrale');
    expect(handleToDisplayName('lvslmedia.bsky.social')).toBe('L’Intégrale');
    expect(handleToMatchingName('integrale.fr')).toBe('L’Intégrale');
  });

  // Account vetting compares these with what a page or profile spells.
  it('leaves the name vetting matches on as it was', () => {
    expect(handleToMatchingName('alternatives-economiques.fr')).toBe('alternatives-economiques');
    expect(handleToMatchingName('mob-media.info')).toBe('mob-media');
    expect(handleToMatchingName('lemonde.fr')).toBe('Le Monde');
    expect(handleToMatchingName('streetpress.bsky.social')).toBe('StreetPress');
  });
});
