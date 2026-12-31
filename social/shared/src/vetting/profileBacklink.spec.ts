import { describe, expect, it } from 'vitest';
import {
  pageDeclaresWebsite,
  registrableDomain,
  type Evidence,
} from './evidence.ts';
import { gatherEvidence, probeProfileBacklink, suffixedUsernames } from './gather.ts';
import { proposeVerdict } from './judge.ts';
import { THREADS, TIKTOK } from './platforms.ts';

const bare = (over: Partial<Evidence> = {}): Evidence => ({
  publisherHandle: 'mediapart.fr',
  website: 'mediapart.fr',
  websiteSource: 'handle',
  websiteNamesPublisher: true,
  declarations: [],
  resolutions: [],
  pagesRead: ['https://mediapart.fr/'],
  pagesFailed: [],
  ...over,
  backlinks: over.backlinks ?? [],
});

describe('reading a profile as evidence in its own right', () => {
  it('strips the scheme, the www and the path from an address', () => {
    expect(registrableDomain('https://www.mediapart.fr/journal')).toBe('mediapart.fr');
  });

  it('finds the publisher\u2019s address printed on a profile', () => {
    expect(pageDeclaresWebsite('<a href="https://www.mediapart.fr/">site</a>', 'mediapart.fr')).toBe(true);
  });

  it('refuses a longer host that merely ends with the address', () => {
    expect(pageDeclaresWebsite('<a href="https://not-mediapart.fr/">x</a>', 'mediapart.fr')).toBe(false);
  });

  it('refuses a host that merely begins with the address', () => {
    expect(pageDeclaresWebsite('<a href="https://mediapart.fr.example.com/">x</a>', 'mediapart.fr')).toBe(false);
  });

  const claiming = (username: string) => ({
    username,
    declaresWebsite: true,
    profileUrl: `https://www.threads.com/@${username}`,
  });

  it('accepts a profile claiming the publisher when the publisher links the same handle on Instagram', () => {
    const verdict = proposeVerdict(
      bare({
        backlinks: [claiming('mediapart')],
        siblingHandles: [{ username: 'mediapart', declaredOn: 'https://mediapart.fr/' }],
      }),
      THREADS,
    );

    expect(verdict).toMatchObject({
      username: 'mediapart',
      official: true,
      needsJudgement: false,
      evidenceUrl: 'https://mediapart.fr/',
      reason: 'the profile declares the publisher, which links the same handle on Instagram',
    });
  });

  it('leaves to a person a profile whose claim nothing of the publisher answers', () => {
    const verdict = proposeVerdict(bare({ backlinks: [claiming('mediapart')] }), THREADS);

    expect(verdict).toMatchObject({ username: 'mediapart', official: false, needsJudgement: true });
  });

  it('is not swayed by another handle the publisher links', () => {
    const verdict = proposeVerdict(
      bare({
        backlinks: [claiming('mediapartfr')],
        siblingHandles: [{ username: 'mediapart', declaredOn: 'https://mediapart.fr/' }],
      }),
      THREADS,
    );

    expect(verdict).toMatchObject({ official: false, needsJudgement: true });
  });

  it('prefers the corroborated profile to one that merely claims, whichever was read first', () => {
    const verdict = proposeVerdict(
      bare({
        backlinks: [claiming('mediapartfr'), claiming('mediapart')],
        siblingHandles: [{ username: 'mediapart', declaredOn: 'https://mediapart.fr/' }],
      }),
      THREADS,
    );

    expect(verdict).toMatchObject({ username: 'mediapart', official: true, needsJudgement: false });
  });

  it.each([
    ['a plain link', '<a href="https://www.instagram.com/Mediapart/">x</a>', ['mediapart']],
    ['an escaped address', '<script>{"u":"https:\\/\\/instagram.com\\/mediapart"}</script>', ['mediapart']],
    ['a post, which is no profile', '<a href="https://www.instagram.com/p/Cabc123/">x</a>', []],
    ['another host', '<a href="https://notinstagram.com/mediapart">x</a>', []],
  ])('gathers the Instagram handles the publisher links from %s', async (_what, html, expected) => {
    const gathered = await gatherEvidence('mediapart.fr', [TIKTOK, THREADS], async (url) =>
      url === 'https://mediapart.fr/' ? new Response(html) : new Response('', { status: 404 }));

    expect(gathered.get('threads')?.siblingHandles?.map((sibling) => sibling.username)).toEqual(expected);
    expect(gathered.get('tiktok')?.siblingHandles).toBeUndefined();
  });

  it('refuses a profile that declares nothing of the publisher', () => {
    const verdict = proposeVerdict(
      bare({
        backlinks: [
          { username: 'mediapart', declaresWebsite: false, profileUrl: 'https://www.threads.com/@mediapart' },
        ],
      }),
      THREADS,
    );

    expect(verdict.official).toBe(false);
    expect(verdict.username).toBeNull();
  });

  it('never reaches the profile route when the address does not name the publisher', () => {
    const verdict = proposeVerdict(
      bare({
        website: 'somewhere-else.fr',
        websiteSource: 'mapping',
        websiteNamesPublisher: false,
        backlinks: [
          { username: 'mediapart', declaresWebsite: true, profileUrl: 'https://www.threads.com/@mediapart' },
        ],
      }),
      THREADS,
    );

    expect(verdict.official).toBe(false);
  });

  it('offers the address\u2019s suffix appended, with and without a separator', () => {
    // The handles these catch: @lemondefr, @arretsurimages_net.
    expect(suffixedUsernames('lemonde.fr')).toEqual(['lemondefr', 'lemonde_fr']);
    expect(suffixedUsernames('arretsurimages.net')).toEqual([
      'arretsurimagesnet',
      'arretsurimages_net',
    ]);
  });

  it('drops the www and any path before shaping a handle', () => {
    expect(suffixedUsernames('https://www.lesjours.fr/abonnez-vous')).toEqual(['lesjoursfr', 'lesjours_fr']);
  });

  it('shapes nothing from an address with no suffix to append', () => {
    expect(suffixedUsernames('localhost')).toEqual([]);
  });

  it('records the profile it read and whether it confirmed', async () => {
    const evidence = bare();
    await probeProfileBacklink(evidence, 'mediapart', THREADS, async () =>
      new Response('<a href="https://www.mediapart.fr/">Mediapart</a>', { status: 200 }));

    expect(evidence.backlinks).toEqual([
      { username: 'mediapart', declaresWebsite: true, profileUrl: 'https://www.threads.com/@mediapart' },
    ]);
  });

  it('records a refusal as a profile that confirmed nothing', async () => {
    const evidence = bare();
    await probeProfileBacklink(evidence, 'mediapart', THREADS, async () =>
      new Response('nope', { status: 404 }));

    expect(evidence.backlinks[0]?.declaresWebsite).toBe(false);
  });

  it('asks about a profile once, however often it is offered', async () => {
    const evidence = bare();
    let calls = 0;
    const once = async () => { calls += 1; return new Response('<a href="https://mediapart.fr/">x</a>'); };
    await probeProfileBacklink(evidence, 'mediapart', THREADS, once);
    await probeProfileBacklink(evidence, 'mediapart', THREADS, once);

    expect(calls).toBe(1);
  });

  it('reads no profile for a platform that offers none', async () => {
    const evidence = bare();
    let calls = 0;
    await probeProfileBacklink(evidence, 'mediapart', TIKTOK, async () => {
      calls += 1;
      return new Response('x');
    });

    expect(calls).toBe(0);
    expect(evidence.backlinks).toEqual([]);
  });
});

describe('a Threads profile linked from a publisher\u2019s page', () => {
  const linking = (username: string, over: Partial<Evidence> = {}, inSameAs = false) =>
    proposeVerdict(
      bare({
        declarations: [{ username, declaredOn: 'https://mediapart.fr/', inSameAs }],
        ...over,
      }),
      THREADS,
    );

  it.each([
    ['nothing but the link points at it', () => linking('a.journalist')],
    ['it only carries the outlet\u2019s name', () => linking('mediapart')],
    ['it only carries the outlet\u2019s address', () => linking('mediapart.fr')],
    ['it only has the handle the publisher links on Instagram', () =>
      linking('mediapart', { siblingHandles: [{ username: 'mediapart', declaredOn: 'https://mediapart.fr/' }] })],
    ['its own page does not name the publisher', () =>
      linking('mediapart', {
        backlinks: [{ username: 'mediapart', declaresWebsite: false, profileUrl: 'https://www.threads.com/@mediapart' }],
      })],
  ])('is left to a person when %s', (_what, verdict) => {
    expect(verdict()).toMatchObject({ needsJudgement: true });
  });

  it.each([
    ['is claimed as the publisher\u2019s own', () => linking('team.mdp', {}, true)],
    ['declares the publisher in return', () =>
      linking('team.mdp', {
        backlinks: [{ username: 'team.mdp', declaresWebsite: true, profileUrl: 'https://www.threads.com/@team.mdp' }],
      })],
  ])('is accepted when it %s', (_what, verdict) => {
    expect(verdict()).toMatchObject({ official: true, needsJudgement: false });
  });
});
