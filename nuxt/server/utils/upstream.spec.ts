import { describe, expect, it } from 'vitest';
import { membersOf, messageOf, shapedLike, statusOf } from './upstream';

// Every field of a highlight is optional, so what tells a member apart
// from anything else is being an object at all — and that is precisely
// what an assertion over the array never checked. A string in the list
// used to arrive as a highlight and fail on first use.
describe('which members are shaped like what we read', () => {
  it('keeps the ones that could carry the fields', () => {
    expect(shapedLike([{ screenName: 'a' }, { url: 'u' }, {}])).toHaveLength(3);
  });

  it('drops the ones that could not', () => {
    expect(shapedLike(['a string', 7, null, undefined, []])).toEqual([]);
  });

  it('keeps only the shaped ones out of a mixed list', () => {
    expect(shapedLike([{ screenName: 'a' }, 'rubbish', null])).toEqual([{ screenName: 'a' }]);
  });
});

describe('what an upstream answer can be asked', () => {
  describe('its status', () => {
    it('is read wherever the client put it', () => {
      expect(statusOf({ statusCode: 401 })).toBe(401);
      expect(statusOf({ status: 503 })).toBe(503);
      expect(statusOf({ response: { status: 429 } })).toBe(429);
    });

    // A status that is not a number is not a status; returning it would
    // put a string where every caller compares against 401.
    it('is nothing where there is no number to read', () => {
      expect(statusOf({ statusCode: 'teapot' })).toBeUndefined();
      expect(statusOf(null)).toBeUndefined();
      expect(statusOf('down')).toBeUndefined();
      expect(statusOf(undefined)).toBeUndefined();
    });
  });

  describe('its message', () => {
    it('is the error’s own, or the string it was thrown as', () => {
      expect(messageOf(new Error('refused'))).toBe('refused');
      expect(messageOf('refused')).toBe('refused');
      expect(messageOf({ message: 'refused' })).toBeUndefined();
      expect(messageOf(null)).toBeUndefined();
    });
  });

  describe('its members', () => {
    it('are found under either name the collection uses', () => {
      expect(membersOf({ 'hydra:member': [1, 2] })).toEqual([1, 2]);
      expect(membersOf({ member: [3] })).toEqual([3]);
    });

    it('are none where the answer carries none', () => {
      expect(membersOf({})).toEqual([]);
      expect(membersOf({ member: 'one' })).toEqual([]);
      expect(membersOf(null)).toEqual([]);
      expect(membersOf('nothing')).toEqual([]);
    });
  });
});
