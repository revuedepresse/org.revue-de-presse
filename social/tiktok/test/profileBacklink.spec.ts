import { describe, expect, it } from 'vitest';
import {
  pageDeclaresWebsite,
  registrableDomain,
  type Evidence,
} from '../src/vetting/evidence.ts';
import { probeProfileBacklink, suffixedUsernames } from '../src/vetting/gather.ts';
import { proposeVerdict } from '../src/vetting/judge.ts';
import { THREADS, TIKTOK } from '../src/vetting/platforms.ts';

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

  it('accepts a profile that declares the publisher\u2019s address, under its own reason', () => {
    const verdict = proposeVerdict(
      bare({
        backlinks: [
          { username: 'mediapart', declaresWebsite: true, profileUrl: 'https://www.threads.com/@mediapart' },
        ],
      }),
      THREADS,
    );

    expect(verdict.official).toBe(true);
    expect(verdict.username).toBe('mediapart');
    expect(verdict.evidenceUrl).toBe('https://www.threads.com/@mediapart');
    // Never merged with publisher declaration: the weaker evidence stays visible.
    expect(verdict.reason).toBe('the profile declares the publisher as its own address');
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
