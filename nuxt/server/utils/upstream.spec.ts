import { describe, expect, it } from 'vitest';
import { membersOf, messageOf, statusOf } from './upstream';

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
