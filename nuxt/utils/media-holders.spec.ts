// Who holds a title, and through what. The record is a graph rather than a
// list: a person holds a company, the company holds a group, the group holds
// the title, and the map is only worth drawing if it can say so.

import { describe, expect, it } from 'vitest';
import { heldBy, holdersAsRead, pathTo } from './media-holders';

const handles = ['lemonde.fr', 'telerama.bsky.social', 'lefigaro.fr'];

const sourced = {
  source: 'https://www.monde-diplomatique.fr/cartes/PPA',
  asOf: '2024-12-17',
  recorded: '2026-12-29',
};

describe('the record of who holds a title', () => {
  it('reads a title held directly', () => {
    const holders = holdersAsRead(
      [{ id: 'someone', label: 'Someone', kind: 'person', holds: [{ what: 'lefigaro.fr', share: 100 }], ...sourced }],
      handles,
    );

    expect(heldBy(holders, 'someone')).toEqual(['lefigaro.fr']);
  });

  it('follows a holding through to the titles at the end of it', () => {
    const holders = holdersAsRead(
      [
        { id: 'person', label: 'A person', kind: 'person', holds: [{ what: 'group', share: 78 }], ...sourced },
        {
          id: 'group',
          label: 'A group',
          kind: 'group',
          holds: [{ what: 'lemonde.fr', share: 100 }, { what: 'telerama.bsky.social' }],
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
        { id: 'person', label: 'A person', kind: 'person', holds: [{ what: 'group', share: 78 }], ...sourced },
        { id: 'group', label: 'A group', kind: 'group', holds: [{ what: 'lemonde.fr', share: 100 }], ...sourced },
      ],
      handles,
    );

    expect(pathTo(holders, 'lemonde.fr')).toEqual([['person', 'group']]);
  });

  it('refuses a holding that names a title the review does not carry', () => {
    expect(() =>
      holdersAsRead(
        [{ id: 'someone', label: 'Someone', kind: 'person', holds: [{ what: 'absent.fr', share: 100 }], ...sourced }],
        handles,
      ),
    ).toThrow(/absent\.fr/);
  });

  it('refuses a record that holds itself, however far around', () => {
    expect(() =>
      holdersAsRead(
        [
          { id: 'one', label: 'One', kind: 'group', holds: [{ what: 'two' }], ...sourced },
          { id: 'two', label: 'Two', kind: 'group', holds: [{ what: 'one' }], ...sourced },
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
            holds: [{ what: 'lefigaro.fr', share: 100 }],
            source: '',
            asOf: '2024-12-17',
            recorded: '2026-12-29',
          },
        ],
        handles,
      ),
    ).toThrow(/someone/);
  });
});

describe('the share a holding carries', () => {
  it('keeps the share the source states, and allows a holding stated without one', () => {
    const holders = holdersAsRead(
      [
        {
          id: 'someone',
          label: 'Someone',
          kind: 'person',
          holds: [{ what: 'lefigaro.fr', share: 51 }, { what: 'lemonde.fr' }],
          ...sourced,
        },
      ],
      handles,
    );

    expect(holders[0]!.holds).toEqual([
      { what: 'lefigaro.fr', share: 51 },
      { what: 'lemonde.fr' },
    ]);
  });

  it('refuses a share that is not a part of something', () => {
    expect(() =>
      holdersAsRead(
        [
          {
            id: 'someone',
            label: 'Someone',
            kind: 'person',
            holds: [{ what: 'lefigaro.fr', share: 140 }],
            ...sourced,
          },
        ],
        handles,
      ),
    ).toThrow(/140/);
  });
});

describe('a holding record says how old the claim it carries is', () => {
  const held = {
    id: 'someone',
    label: 'Someone',
    kind: 'person' as const,
    holds: [{ what: 'lefigaro.fr', share: 100 }],
  };

  it('refuses a holder that does not date the source it was read from', () => {
    expect(() =>
      holdersAsRead([{ ...held, ...sourced, asOf: '  ' }], handles),
    ).toThrow(/does not say when the source/i);
  });

  it('keeps the day the source was last revised apart from the day it was read', () => {
    const [one] = holdersAsRead([{ ...held, ...sourced }], handles);

    // A reader judging "is this still true?" needs the source's own date; the
    // day we read it says only when the import ran.
    expect(one?.asOf).toBe('2024-12-17');
    expect(one?.recorded).toBe('2026-12-29');
  });
});

describe('a holder may carry the page that describes it', () => {
  const held = {
    id: 'someone',
    label: 'Someone',
    kind: 'person' as const,
    holds: [{ what: 'lefigaro.fr', share: 100 }],
  };

  it('keeps an address on Wikipedia', () => {
    const [one] = holdersAsRead(
      [{ ...held, ...sourced, wikipedia: 'https://fr.wikipedia.org/wiki/Someone' }],
      handles,
    );

    expect(one?.wikipedia).toBe('https://fr.wikipedia.org/wiki/Someone');
  });

  it('refuses an address that is not one', () => {
    // A holder is a named person or company, and a page wrongly attached to
    // one makes a claim about them. Only Wikipedia, and only over https.
    expect(() =>
      holdersAsRead([{ ...held, ...sourced, wikipedia: 'https://example.com/Someone' }], handles),
    ).toThrow(/wikipedia/i);
  });

  it('is content to carry none', () => {
    const [one] = holdersAsRead([{ ...held, ...sourced }], handles);

    expect(one?.wikipedia).toBeUndefined();
  });
});
