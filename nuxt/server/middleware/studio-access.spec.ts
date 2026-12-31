import { describe, expect, it } from 'vitest';
import { leadsToStudio, studioAnswerFor } from './studio-access';

const basic = (said: string): string => `Basic ${Buffer.from(said).toString('base64')}`;

describe('the addresses the studio answers at', () => {
  it.each([
    '/studio/tiktok',
    '/studio',
    '/studio/tiktok/',
    '/STUDIO/tiktok',
    '/st%75dio/tiktok',
    '//studio//tiktok',
    '/fr-FR/studio/tiktok',
    '/api/tiktok/publish',
    '/API/TikTok/publish',
    '/api//tiktok/render',
    '/api%2Ftiktok/render',
    '/api/tiktok/render?date=2026-01-01',
  ])('include %s', (path) => {
    expect(leadsToStudio(path)).toBe(true);
  });

  it.each(['/', '/sources', '/api/highlights', '/en-US/studios', '/mentions-legales?next=/studio/x'])(
    'do not include %s',
    (path) => {
      expect(leadsToStudio(path)).toBe(false);
    },
  );
});

describe('who the studio answers', () => {
  it('is nobody where no token is set', () => {
    expect(studioAnswerFor('', undefined)).toBe('absent');
    expect(studioAnswerFor('', basic('studio:'))).toBe('absent');
  });

  it('is whoever holds the token', () => {
    expect(studioAnswerFor('to:ken', basic('anyone:to:ken'))).toBe('open');
  });

  it.each([undefined, '', 'Bearer to:ken', 'Basic !!!', basic('token'), basic('studio:'), basic('studio:other')])(
    'is not whoever says %j',
    (said) => {
      expect(studioAnswerFor('token', said)).toBe('refused');
    },
  );
});
