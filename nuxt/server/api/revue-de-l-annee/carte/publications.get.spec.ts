import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { TopicPublicationsArtifact } from '../../../../utils/topic-publications';

declare const globalThis: any;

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
  globalThis.defineEventHandler = (handler: any) => handler;
  globalThis.getQuery = (event: any) => event.__query ?? {};
  globalThis.setResponseHeader = (_event: any, name: string, value: string) => {
    headers[name] = value;
  };
  globalThis.createError = (e: any) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
});

afterEach(() => {
  delete globalThis.defineEventHandler;
  delete globalThis.getQuery;
  delete globalThis.setResponseHeader;
  delete globalThis.createError;
});

const call = async (query: Record<string, string> = {}) => {
  const handler = (await import('./publications.get')).default as any;
  return handler({ __query: query });
};

describe('GET /api/revue-de-l-annee/carte/publications', () => {
  it('serves one subject, as it always has', async () => {
    const body = await call({ sujet: '0', liste: 'presse-francaise' });

    expect(body.posts.map((post: { handle: string }) => post.handle)).toEqual(['a.fr']);
  });

  it('serves a family in one answer, so its count opens like a subject’s', async () => {
    const body = await call({ sujets: '0,1,2', liste: 'presse-francaise' });

    expect(body.posts).toHaveLength(3);
  });

  it('ranks a family’s publications by how far they travelled, across its subjects', async () => {
    const body = await call({ sujets: '0,1,2', liste: 'presse-francaise' });

    expect(body.posts.map((post: { handle: string }) => post.handle)).toEqual([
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
