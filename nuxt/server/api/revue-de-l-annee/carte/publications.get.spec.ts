import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { TopicPublicationsArtifact } from '../../../../utils/topic-publications';
import {
  handing,
  nothing,
  refusing,
  serverGlobals,
  type Handler,
  type StubEvent,
} from '../../../../test/nitro';

/** What this endpoint answers with: the publications under the subjects asked for. */
type Answered = { posts: TopicPublicationsArtifact['posts'] };

const artifact: TopicPublicationsArtifact = {
  years: [2025, 2026],
  posts: [
    { handle: 'a.fr', text: 'un', at: '2025-03-05T08:12:00', likes: 300, reposts: 40 },
    { handle: 'b.fr', text: 'deux', at: '2026-01-02T19:00:00', likes: 5, reposts: 1 },
    { handle: 'c.fr', text: 'trois', at: '2026-02-02T19:00:00', likes: 9, reposts: 80 },
  ],
  lists: [{ list: 'presse-francaise', regions: { '0': [0], '1': [1], '2': [2] } }],
};

const headers: Record<string, string> = {};

beforeEach(() => {
  vi.resetModules();
  vi.doMock('../../../utils/year-review-bundle', () => ({
    readTopicPublications: async () => artifact,
  }));
  serverGlobals.defineEventHandler = (handler) => handler;
  serverGlobals.getQuery = (event: StubEvent) => event.__query ?? {};
  serverGlobals.setResponseHeader = (_event: StubEvent, name: string, value: string) => {
    headers[name] = value;
  };
  serverGlobals.createError = (e) => refusing(e.statusMessage ?? 'err', e.statusCode);
});

afterEach(() => {
  delete serverGlobals.defineEventHandler;
  delete serverGlobals.getQuery;
  delete serverGlobals.setResponseHeader;
  delete serverGlobals.createError;
});

const call = async (query: Record<string, string> = {}): Promise<Answered> => {
  const handler = (await import('./publications.get')).default as Handler<Answered>;
  return handing(handler, { ...nothing(), __query: query });
};

describe('GET /api/revue-de-l-annee/carte/publications', () => {
  it('serves one subject, as it always has', async () => {
    const body = await call({ sujet: '0', liste: 'presse-francaise' });

    expect(body.posts.map((post) => post.handle)).toEqual(['a.fr']);
  });

  it('serves a family in one answer, so its count opens like a subject’s', async () => {
    const body = await call({ sujets: '0,1,2', liste: 'presse-francaise' });

    expect(body.posts).toHaveLength(3);
  });

  it('ranks a family’s publications by how far they travelled, across its subjects', async () => {
    const body = await call({ sujets: '0,1,2', liste: 'presse-francaise' });

    expect(body.posts.map((post) => post.handle)).toEqual([
      'c.fr',
      'a.fr',
      'b.fr',
    ]);
  });

  it('refuses a request that names no subject', async () => {
    await expect(call({ liste: 'presse-francaise' })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('refuses a family whose subjects are not whole numbers', async () => {
    await expect(call({ sujets: '0,deux', liste: 'presse-francaise' })).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});

describe('GET /api/revue-de-l-annee/carte/publications, asked for too much', () => {
  it('lists a publication once however often its subject is named', async () => {
    const body = await call({ sujets: '0,0,0', liste: 'presse-francaise' });
    expect(body.posts).toHaveLength(1);
  });

  it('passes over a subject it does not hold', async () => {
    const body = await call({ sujets: '0,99', liste: 'presse-francaise' });
    expect(body.posts).toHaveLength(1);
  });

  it('refuses more subjects than any map draws', async () => {
    const sujets = Array.from({ length: 1000 }, (_, i) => i % 3).join(',');
    await expect(call({ sujets, liste: 'presse-francaise' })).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('caps the answer at the most travelled posts', async () => {
    const many = {
      ...artifact,
      posts: Array.from({ length: 6000 }, (_, i) => ({
        handle: 'a.fr',
        text: `post ${i}`,
        at: '2026-01-02T19:00:00',
        likes: 6000 - i,
        reposts: 0,
      })),
      lists: [
        {
          list: 'presse-francaise',
          regions: { '0': Array.from({ length: 6000 }, (_, i) => i) },
        },
      ],
    };
    vi.doMock('../../../utils/year-review-bundle', () => ({
      readTopicPublications: async () => many,
    }));
    vi.resetModules();

    const body = await call({ sujet: '0', liste: 'presse-francaise' });

    expect(body.posts).toHaveLength(5000);
    expect(body.posts[0]?.likes).toBe(6000);
  });
});
