import { describe, expect, it } from 'vitest';
import { chosenUsernames, confirmChosenAccount, isPersonsChoice } from './confirmChoice.ts';
import type { Evidence } from './evidence.ts';
import type { Proposal } from './judge.ts';
import type { MentionedAccount } from '../mentionedAccount.ts';
import { THREADS, TIKTOK } from './platforms.ts';

const CHOSEN: Record<string, MentionedAccount> = {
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

  const silent: Proposal = {
    ...undecided,
    username: null,
    official: false,
    evidenceUrl: null,
    needsJudgement: false,
    alternatives: [],
    reason: 'none of its pages could be read',
  };

  it('keeps the choice where the crawl found no account at all', () => {
    const confirmed = confirmChosenAccount(
      silent,
      evidenceWith([{ username: 'artefr', exists: true }]),
      CHOSEN,
      THREADS,
    );

    expect(confirmed).toMatchObject({
      username: 'artefr',
      official: true,
      evidenceUrl: 'https://www.arte.tv/fr/',
      needsJudgement: false,
    });
    expect(confirmed?.reason).toBe(
      'a person chose @artefr, and the account still answers; the crawl: none of its pages could be read',
    );
  });

  it('drops the choice with the account, where the crawl found none either', () => {
    expect(
      confirmChosenAccount(silent, evidenceWith([{ username: 'artefr', exists: false }]), CHOSEN, TIKTOK),
    ).toBeNull();
  });

  it('confirms no account a person recorded without vouching for it', () => {
    const unsure = { 'artefr.bsky.social': { username: 'artefr', verified: false } };

    expect(
      confirmChosenAccount(silent, evidenceWith([{ username: 'artefr', exists: true }]), unsure, THREADS),
    ).toBeNull();
  });

  it('tells a verdict a person stands behind from one that is only the crawl\u2019s', () => {
    const official = { ...undecided, username: 'artefr', needsJudgement: false };

    expect(isPersonsChoice(official, CHOSEN)).toBe(true);
    expect(isPersonsChoice({ ...official, username: 'artetv_en' }, CHOSEN)).toBe(false);
    expect(isPersonsChoice({ ...official, needsJudgement: true }, CHOSEN)).toBe(false);
    expect(isPersonsChoice({ ...official, official: false }, CHOSEN)).toBe(false);
    expect(isPersonsChoice(official, {})).toBe(false);
  });

  it('names the chosen account so the gatherer probes it', () => {
    expect(chosenUsernames('artefr.bsky.social', CHOSEN)).toEqual(['artefr']);
    expect(chosenUsernames('nobody.bsky.social', CHOSEN)).toEqual([]);
  });
});
