import { describe, expect, it } from 'vitest';
import { MAX_DAYS_SINCE_LAST_POST, TIKTOK_ACCOUNTS, mentionFor } from '../src/tiktokMentions.ts';

describe('mentionFor', () => {
  it('credits Reporterre at the handle they confirmed', () => {
    expect(mentionFor('reporterre.net', TIKTOK_ACCOUNTS, new Date('2026-12-30'))).toBe(
      '@reporterre_media',
    );
  });

  it('stops crediting them once the confirmation has gone stale', () => {
    expect(mentionFor('reporterre.net', TIKTOK_ACCOUNTS, new Date('2027-03-01'))).toBeNull();
  });

  it('mentions an outlet whose TikTok account was confirmed', () => {
    const account = { username: 'example', verified: true, lastPostedOn: '2026-12-17' };

    expect(mentionFor('example.test', { 'example.test': account }, new Date('2026-12-18T12:00:00Z')))
      .toBe('@example');
  });

  it('refuses to mention an account nobody has confirmed', () => {
    expect(mentionFor('example.test', { 'example.test': { username: 'example', verified: false } }))
      .toBeNull();
  });

  it('says nothing about an outlet it has never heard of', () => {
    expect(mentionFor('unknown.test', {})).toBeNull();
  });

  it('tags only the outlets whose account was corroborated and is alive', () => {
    const tagged = Object.entries(TIKTOK_ACCOUNTS)
      .filter(([, a]) => a.verified)
      .map(([handle]) => handle);

    expect(tagged).toHaveLength(29);
    expect(tagged).toContain('mediapart.fr');
    expect(tagged).toContain('vert.eco');
    expect(tagged).toContain('npr.org');
    expect(tagged).toContain('nytimes.com');
    expect(tagged).toContain('wired.com');
    expect(tagged).toContain('reporterre.net');
    expect(tagged).toContain('alternatives-economiques.fr');
  });

  it('keeps the outlets nobody could find, so the gap is not re-searched', () => {
    expect(TIKTOK_ACCOUNTS['lecanardenchaine.fr']?.username).toBeNull();
    expect(TIKTOK_ACCOUNTS['la-croix.com']?.username).toBeNull();
    expect(TIKTOK_ACCOUNTS['factuel.afp.com']?.username).toBeNull();
  });

  it('records an account it must never tag, so nobody re-adds it', () => {
    expect(TIKTOK_ACCOUNTS['labreche.bsky.social']?.username).toBeNull();
    expect(TIKTOK_ACCOUNTS['labreche.bsky.social']?.note).toMatch(/NEVER use @labreche/);
    expect(TIKTOK_ACCOUNTS['lepoint.fr']?.username).toBe('lepointfr');
  });
});

describe('TIKTOK_ACCOUNTS — a verified claim must be checkable', () => {
  it('cites evidence for every account it calls verified', () => {
    const unevidenced = Object.entries(TIKTOK_ACCOUNTS)
      .filter(([, account]) => account.verified && !account.evidence)
      .map(([handle]) => handle);

    expect(unevidenced).toEqual([]);
  });

  it('dates every verified account, by its last post or its last confirmation', () => {
    const undated = Object.entries(TIKTOK_ACCOUNTS)
      .filter(([, account]) => account.verified && !account.lastPostedOn && !account.confirmedOn)
      .map(([handle]) => handle);

    expect(undated).toEqual([]);
  });

  it('never calls an account verified without naming it', () => {
    const nameless = Object.entries(TIKTOK_ACCOUNTS)
      .filter(([, account]) => account.verified && !account.username)
      .map(([handle]) => handle);

    expect(nameless).toEqual([]);
  });
});

describe('mentionFor — an account that stopped posting is a dead tag', () => {
  const asOf = new Date('2026-12-18T12:00:00Z');
  const live = {
    username: 'outlet',
    verified: true,
    evidence: 'https://outlet.fr/',
    lastPostedOn: '2026-12-17',
  };

  it('tags an outlet still posting', () => {
    expect(mentionFor('outlet.fr', { 'outlet.fr': live }, asOf)).toBe('@outlet');
  });

  it('leaves a long-dormant account alone', () => {
    const dormant = { ...live, lastPostedOn: '2026-05-01' };

    expect(mentionFor('outlet.fr', { 'outlet.fr': dormant }, asOf)).toBeNull();
  });

  it('will not tag an account whose activity nobody recorded', () => {
    const { lastPostedOn, ...unmeasured } = live;

    expect(mentionFor('outlet.fr', { 'outlet.fr': unmeasured }, asOf)).toBeNull();
  });

  it('keeps a low-volume outlet that posts steadily', () => {
    const monthly = { ...live, lastPostedOn: '2026-12-14' };

    expect(mentionFor('outlet.fr', { 'outlet.fr': monthly }, asOf)).toBe('@outlet');
  });

  it('states the window it applies, so it can be argued with', () => {
    expect(MAX_DAYS_SINCE_LAST_POST).toBe(30);
  });
});
