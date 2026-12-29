// Who holds a title, and through what. The record is a graph rather than a
// list: a person holds a company, the company holds a group, the group holds
// the title, and the map is only worth drawing if it can say so.

import { describe, expect, it } from 'vitest';
import { heldBy, holdersAsRead, pathTo } from './media-holders';

const handles = ['lemonde.fr', 'telerama.bsky.social', 'lefigaro.fr'];

const sourced = {
  source: 'https://www.monde-diplomatique.fr/cartes/PPA',
  recorded: '2026-12-29',
};

describe('the record of who holds a title', () => {
  it('reads a title held directly', () => {
    const holders = holdersAsRead(
      [{ id: 'someone', label: 'Someone', kind: 'person', holds: ['lefigaro.fr'], ...sourced }],
      handles,
    );

    expect(heldBy(holders, 'someone')).toEqual(['lefigaro.fr']);
  });

  it('follows a holding through to the titles at the end of it', () => {
    const holders = holdersAsRead(
      [
        { id: 'person', label: 'A person', kind: 'person', holds: ['group'], ...sourced },
        {
          id: 'group',
          label: 'A group',
          kind: 'group',
          holds: ['lemonde.fr', 'telerama.bsky.social'],
          ...sourced,
        },
      ],
      handles,
    );

    expect(heldBy(holders, 'person')).toEqual(['lemonde.fr', 'telerama.bsky.social']);
  });

  it('names the chain a title is held through, longest first', () => {
    const holders = holdersAsRead(
      [
        { id: 'person', label: 'A person', kind: 'person', holds: ['group'], ...sourced },
        { id: 'group', label: 'A group', kind: 'group', holds: ['lemonde.fr'], ...sourced },
      ],
      handles,
    );

    expect(pathTo(holders, 'lemonde.fr')).toEqual([['person', 'group']]);
  });

  it('refuses a holding that names a title the review does not carry', () => {
    expect(() =>
      holdersAsRead(
        [{ id: 'someone', label: 'Someone', kind: 'person', holds: ['absent.fr'], ...sourced }],
        handles,
      ),
    ).toThrow(/absent\.fr/);
  });

  it('refuses a record that holds itself, however far around', () => {
    expect(() =>
      holdersAsRead(
        [
          { id: 'one', label: 'One', kind: 'group', holds: ['two'], ...sourced },
          { id: 'two', label: 'Two', kind: 'group', holds: ['one'], ...sourced },
        ],
        handles,
      ),
    ).toThrow(/one/);
  });

  it('refuses a claim that says nothing about where it came from', () => {
    expect(() =>
      holdersAsRead(
        [
          {
            id: 'someone',
            label: 'Someone',
            kind: 'person',
            holds: ['lefigaro.fr'],
            source: '',
            recorded: '2026-12-29',
          },
        ],
        handles,
      ),
    ).toThrow(/someone/);
  });
});
