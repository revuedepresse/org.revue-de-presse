import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  dayAndHourOf, inPlace, mayBeScheduled, missingChoice, momentOf, moved, noChoices, videoOnTikTok,
  type Creator, type OwnPost,
} from './studio';
import { languageFrom, say, sayProblem, STUDIO_MESSAGES } from './studio-messages';

const creator: Creator = {
  account: 'open-me', nickname: 'Me', username: 'me', avatar: null, privacyLevels: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
  commentsOff: false, duetsOff: false, stitchesOff: false, mostSeconds: 300,
};

describe('posts found by asking again', () => {
  const post = (uri: string, text = uri): OwnPost => ({
    uri, text, name: 'Me', handle: 'me.example', avatar: null, at: '2027-01-01T12:00:00Z', pictures: 0, images: [],
    story: { url: 'https://bsky.app/profile/a/post/1', outlet: 'a', headline: null, day: '2027-01-01' },
  });

  it('come after those already shown, which keep their place', () => {
    const now = inPlace([post('a'), post('c'), post('gone')], [post('a', 'new words'), post('b'), post('c')]);

    expect(now.map(({ text }) => text)).toEqual(['new words', 'c', 'b']);
  });
});

describe('what a person has to choose', () => {
  it('starts with nothing chosen and nothing allowed', () => {
    const { description, privacyLevel, ...ticks } = noChoices();

    expect([description, privacyLevel]).toEqual(['', null]);
    expect(Object.values(ticks).every((tick) => tick === false)).toBe(true);
  });

  it.each([
    ['choose-privacy', {}],
    ['privacy-unavailable', { privacyLevel: 'FOLLOWER_OF_CREATOR' }],
    ['disclosure-incomplete', { privacyLevel: 'PUBLIC_TO_EVERYONE', commercial: true }],
    ['branded-private', { privacyLevel: 'SELF_ONLY', commercial: true, brandedContent: true }],
    ['description-too-long', { privacyLevel: 'SELF_ONLY', description: '🗞'.repeat(1_101) }],
    [null, { privacyLevel: 'PUBLIC_TO_EVERYONE', commercial: true, brandedContent: true }],
    [null, { privacyLevel: 'SELF_ONLY', commercial: false, brandedContent: true }],
  ] as const)('%s', (code, said) => {
    expect(missingChoice({ ...noChoices(), ...said }, creator)).toBe(code);
  });

  it('needs an account that takes a minute', () => {
    expect(missingChoice({ ...noChoices(), privacyLevel: 'SELF_ONLY' }, { ...creator, mostSeconds: 59 })).toBe('too-long');
  });
});

describe('an hour on somebody’s clock', () => {
  it.each([
    ['2027-01-10', '09:30', 'Europe/Paris', '2027-01-10T08:30:00Z'],
    ['2027-07-10', '09:30', 'Europe/Paris', '2027-07-10T07:30:00Z'],
    ['2027-01-10', '23:30', 'America/Los_Angeles', '2027-01-11T07:30:00Z'],
    ['2027-01-10', '00:15', 'Pacific/Kiritimati', '2027-01-09T10:15:00Z'],
    ['2027-01-10', '12:00', 'Asia/Kathmandu', '2027-01-10T06:15:00Z'],
    ['2027-03-28', '03:00', 'Europe/Paris', '2027-03-28T01:00:00Z'],
    ['2027-10-31', '02:30', 'Europe/Paris', '2027-10-31T00:30:00Z'],
  ])('%s %s in %s', (day, hour, zone, instant) => {
    const moment = momentOf(day, hour, zone);

    expect(moment).toBe(Date.parse(instant) / 1_000);
    expect(dayAndHourOf(moment ?? 0, zone)).toEqual({ day, hour });
  });

  it('names nothing when the clocks skip it, or when it is no date', () => {
    expect(momentOf('2027-03-28', '02:30', 'Europe/Paris')).toBeNull();
    expect(momentOf('2027-02-30', '12:00', 'Europe/Paris')).toBeNull();
    expect(momentOf('', '', 'Europe/Paris')).toBeNull();
  });

  it('may be from fifteen minutes to thirty days ahead', () => {
    expect([899, 900, 30 * 86_400, 30 * 86_400 + 1].map((ahead) => mayBeScheduled(1_000 + ahead, 1_000))).toEqual([false, true, true, false]);
  });
});

describe('the order of the cards', () => {
  it('moves one place, and never off the end', () => {
    expect(moved(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moved(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moved(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});

describe('the words of the page', () => {
  const REFUSALS = [
    'account-changed', 'already-published', 'already-started', 'bad-day', 'bad-handle', 'bad-list', 'bad-request', 'bad-time', 'bad-video', 'barred',
    'bluesky-sign-in', 'bluesky-unavailable', 'branded-private', 'busy', 'cannot-post-now', 'choose-privacy', 'daily-limit',
    'description-too-long', 'disclosure-incomplete', 'interaction-unavailable', 'no-answer', 'not-found', 'not-your-post',
    'permission-missing', 'post-changed', 'privacy-unavailable', 'private-account-needed', 'render-pending', 'sign-in-expired',
    'signed-out', 'tiktok-busy', 'tiktok-disconnected', 'tiktok-sign-in', 'tiktok-unavailable', 'too-few-posts', 'too-long', 'too-many-posts',
    'too-many-scheduled', 'video-expired',
  ];

  it.each(REFUSALS)('explain %s in both languages', (code) => {
    for (const language of ['fr', 'en'] as const) expect(sayProblem(language, code)).not.toBe(say(language, 'unknown', { code }));
  });

  it('carry the same blanks in both languages', () => {
    const blanks = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
    for (const word of Object.keys(STUDIO_MESSAGES.fr) as (keyof typeof STUDIO_MESSAGES.fr)[]) {
      expect(blanks(STUDIO_MESSAGES.en[word]), word).toEqual(blanks(STUDIO_MESSAGES.fr[word]));
    }
  });

  it('fill their blanks, and show TikTok’s own code bare', () => {
    expect(say('en', 'render-queued', { n: 3 })).toContain('position 3');
    expect(sayProblem('en', 'tiktok:video_pull_failed')).toContain('tiktok:video_pull_failed');
    expect(sayProblem('en', '<b>toString')).toBe('That did not work (btoString).');
  });

  it('follow the browser’s language', () => {
    expect(['fr-FR,en;q=0.5', 'en-US', undefined].map(languageFrom)).toEqual(['fr', 'en', 'en']);
  });
});

describe('a finished video', () => {
  it('has an address only with its account and its number', () => {
    expect(videoOnTikTok('me', '75')).toBe('https://www.tiktok.com/@me/video/75');
    expect(videoOnTikTok(null, '75')).toBeNull();
  });
});

describe('what Bluesky reads about the studio', () => {
  it('asks for identity alone, and comes back to our callback', () => {
    const metadata = JSON.parse(readFileSync(new URL('../public/studio-client-metadata.json', import.meta.url), 'utf8'));

    expect(metadata).toMatchObject({ scope: 'atproto', token_endpoint_auth_method: 'none', dpop_bound_access_tokens: true });
    expect(metadata.client_id).toBe('https://revue-de-presse.org/studio-client-metadata.json');
    expect(metadata.redirect_uris).toEqual(['https://revue-de-presse.org/api/studio/bluesky/callback']);
  });
});
