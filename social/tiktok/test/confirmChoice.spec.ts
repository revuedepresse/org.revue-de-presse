import { describe, expect, it } from 'vitest';
import { chosenUsernames, confirmChosenAccount } from '../src/vetting/confirmChoice.ts';
import type { Evidence } from '../src/vetting/evidence.ts';
import type { Proposal } from '../src/vetting/judge.ts';
import type { TikTokAccount } from '../src/tiktokMentions.ts';
import { THREADS, TIKTOK } from '../src/vetting/platforms.ts';

const CHOSEN: Record<string, TikTokAccount> = {
  'artefr.bsky.social': {
    username: 'artefr',
    verified: true,
    evidence: 'https://www.arte.tv/fr/',
    lastPostedOn: '2026-12-18',
  },
};

function evidenceWith(resolutions: Evidence['resolutions']): Evidence {
  return {
    publisherHandle: 'artefr.bsky.social',
    website: 'arte.tv',
    websiteSource: 'mapping',
    websiteNamesPublisher: true,
    backlinks: [],
    declarations: [],
    resolutions,
    pagesRead: [],
    pagesFailed: [],
  };
}

const undecided: Proposal = {
  publisherHandle: 'artefr.bsky.social',
  username: 'artetv_en',
  official: true,
  evidenceUrl: 'https://www.arte.tv/fr/',
  needsJudgement: true,
  alternatives: ['arte'],
  reason: 'evidence admits more than one account',
};

describe('confirming the account a person chose', () => {
  it('keeps the choice and reports that it still answers', () => {
    const confirmed = confirmChosenAccount(
      undecided,
      evidenceWith([{ username: 'artefr', exists: true, authorName: 'ARTE' }]),
      CHOSEN, TIKTOK,
    );

    expect(confirmed?.username).toBe('artefr');
    expect(confirmed?.official).toBe(true);
    expect(confirmed?.needsJudgement).toBe(false);
    expect(confirmed?.reason).toContain('a person chose @artefr');
    expect(confirmed?.reason).toContain('still answers');
  });

  it('confirms nothing when the chosen account has gone', () => {
    expect(
      confirmChosenAccount(
        undecided,
        evidenceWith([{ username: 'artefr', exists: false }]),
        CHOSEN, TIKTOK,
      ),
    ).toBeNull();
  });

  it('keeps a choice the platform refuses to show, claiming no answer', () => {
    const confirmed = confirmChosenAccount(
      undecided,
      evidenceWith([{ username: 'artefr', exists: false }]),
      CHOSEN,
      THREADS,
    );

    expect(confirmed).toMatchObject({ username: 'artefr', official: true, needsJudgement: false });
    expect(confirmed?.reason).toContain('a person chose @artefr');
    expect(confirmed?.reason).not.toContain('answers');
  });

  it('confirms nothing for a publisher nobody chose for', () => {
    expect(
      confirmChosenAccount(
        { ...undecided, publisherHandle: 'unknown.bsky.social' },
        evidenceWith([{ username: 'artefr', exists: true }]),
        CHOSEN, TIKTOK,
      ),
    ).toBeNull();
  });

  it('leaves a decided proposal alone', () => {
    expect(
      confirmChosenAccount(
        { ...undecided, needsJudgement: false },
        evidenceWith([{ username: 'artefr', exists: true }]),
        CHOSEN, TIKTOK,
      ),
    ).toBeNull();
  });

  it('names the chosen account so the gatherer probes it', () => {
    expect(chosenUsernames('artefr.bsky.social', CHOSEN)).toEqual(['artefr']);
    expect(chosenUsernames('nobody.bsky.social', CHOSEN)).toEqual([]);
  });
});
