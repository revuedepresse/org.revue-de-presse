import { describe, expect, it } from 'vitest';
import { membersToAdd, membersToRemove } from '../src/listMembership';

describe('bringing a list to match the curated membership', () => {
  it('adds only the members the list does not already hold', () => {
    const wanted = [{ handle: 'npr.org', did: 'did:a' }, { handle: 'wsj.com', did: 'did:b' }];
    const present = [{ did: 'did:a', rkey: '1' }];

    expect(membersToAdd(wanted, present)).toEqual([{ handle: 'wsj.com', did: 'did:b' }]);
  });

  it('adds nothing when the list already matches, so a re-run is a no-op', () => {
    const wanted = [{ handle: 'npr.org', did: 'did:a' }];
    const present = [{ did: 'did:a', rkey: '1' }];

    expect(membersToAdd(wanted, present)).toEqual([]);
    expect(membersToRemove(wanted, present)).toEqual([]);
  });

  it('reports members present in the list but absent from the curated file', () => {
    // Removal is reported, never performed: dropping a publisher silently
    // would change what the edition covers without a trace in the repository.
    const wanted = [{ handle: 'npr.org', did: 'did:a' }];
    const present = [{ did: 'did:a', rkey: '1' }, { did: 'did:stale', rkey: '2' }];

    expect(membersToRemove(wanted, present)).toEqual([{ did: 'did:stale', rkey: '2' }]);
  });
});
