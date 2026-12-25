import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PUBLISHER_LISTS } from './publisher-lists';
import { PUBLISHER_LIST_UIDS } from './publisher-list-uids.generated';
import { moduleFromCatalogue, parseCatalogue, type CatalogueEntries } from './catalogue';

const payload = (member: unknown) => ({ member });

describe('parseCatalogue', () => {
  it('reads the uid the API minted for each list it serves', () => {
    const entries = parseCatalogue(
      payload([
        { id: 'fr', uid: 'uid-fr', default: true },
        { id: 'coop-medias', uid: 'uid-coop', default: false },
        { id: 'fr-coop-medias', uid: 'uid-both', default: false },
        { id: 'us', uid: 'uid-us', default: false },
      ]),
    );

    expect(entries).toEqual({
      'presse-francaise': 'uid-fr',
      'medias-societaires-coop-medias': 'uid-coop',
      'presse-francaise-et-medias-societaires-coop-medias': 'uid-both',
      'us-media': 'uid-us',
    });
  });

  it('reads a hydra collection as well as a plain one', () => {
    const entries = parseCatalogue({
      'hydra:member': [
        { id: 'fr', uid: 'uid-fr', default: true },
        { id: 'coop-medias', uid: 'uid-coop', default: false },
        { id: 'fr-coop-medias', uid: 'uid-both', default: false },
        { id: 'us', uid: 'uid-us', default: false },
      ],
    });

    expect(entries['presse-francaise']).toBe('uid-fr');
  });

  it('refuses a catalogue that leaves one of the lists this site has out', () => {
    expect(() => parseCatalogue(payload([{ id: 'fr', uid: 'uid-fr', default: true }]))).toThrow(
      /medias-societaires-coop-medias/,
    );
  });

  it('refuses a list this site does not know, rather than inventing an address for it', () => {
    expect(() =>
      parseCatalogue(
        payload([
          ...PUBLISHER_LISTS.map((list) => ({ id: list.apiId, uid: `uid-${list.id}`, default: false })),
          { id: 'medias-belges', uid: 'uid-be', default: false },
        ]),
      ),
    ).toThrow(/medias-belges/);
  });

  it('refuses an entry with no uid, which would send an empty list on the wire', () => {
    expect(() =>
      parseCatalogue(
        payload(PUBLISHER_LISTS.map((list) => ({ id: list.apiId, uid: '', default: false }))),
      ),
    ).toThrow(/uid/);
  });

  it('refuses a body that is not a collection at all', () => {
    expect(() => parseCatalogue({ detail: 'Not Found' })).toThrow();
  });
});

describe('moduleFromCatalogue', () => {
  const entries = Object.fromEntries(
    PUBLISHER_LISTS.map((list) => [list.id, `uid-${list.id}`]),
  ) as CatalogueEntries;

  it('writes every uid it was given', () => {
    const source = moduleFromCatalogue(entries);

    for (const list of PUBLISHER_LISTS) {
      expect(source).toContain(`'${list.id}': 'uid-${list.id}'`);
    }
  });

  it('says the file is generated, so nobody edits it by hand', () => {
    expect(moduleFromCatalogue(entries)).toMatch(/generated/i);
  });

  it('ends with a newline, as every other file in this package does', () => {
    expect(moduleFromCatalogue(entries).endsWith('\n')).toBe(true);
  });
});

describe('the committed copy', () => {
  it('is what the generator would write, so a build leaves the tree clean', () => {
    const onDisk = readFileSync(new URL('./publisher-list-uids.generated.ts', import.meta.url), 'utf8');

    expect(moduleFromCatalogue(PUBLISHER_LIST_UIDS)).toBe(onDisk);
  });
});
