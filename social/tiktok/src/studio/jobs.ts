import { openAsBlob } from 'node:fs';
import { z } from 'zod';
import { Job } from './cards.ts';

const Token = z.object({ access_token: z.string().min(1) });

export type Jobs = {
  claim: () => Promise<Job | null>;
  deliver: (id: string, videoPath: string) => Promise<void>;
  fail: (id: string) => Promise<void>;
};

export function jobsOf(opts: { baseUrl: string; clientSecret: string; fetcher?: typeof fetch }): Jobs {
  const fetcher = opts.fetcher ?? fetch;

  async function call(path: string, init: RequestInit): Promise<Response> {
    const answer = await fetcher(new URL(path, opts.baseUrl), { ...init, signal: AbortSignal.timeout(120_000) });
    if (!answer.ok) {
      throw new Error(`${path} answered ${answer.status}`);
    }

    return answer;
  }

  // A render outlives a short token, so each request mints its own.
  async function authorised(path: string, init: RequestInit): Promise<Response> {
    const basic = Buffer.from(`:${opts.clientSecret}`).toString('base64');
    const minted = await call('/api/token', { method: 'POST', headers: { authorization: `Basic ${basic}` } });
    const { access_token } = Token.parse(await minted.json());

    return call(path, { ...init, headers: { ...init.headers, authorization: `Bearer ${access_token}` } });
  }

  return {
    async claim() {
      const answer = await authorised('/api/studio/jobs/claim', { method: 'POST' });

      return answer.status === 204 ? null : Job.parse(await answer.json());
    },
    async deliver(id, videoPath) {
      await authorised(`/api/studio/jobs/${id}/video`, {
        method: 'PUT',
        headers: { 'content-type': 'video/mp4' },
        body: await openAsBlob(videoPath),
      });
    },
    async fail(id) {
      await authorised(`/api/studio/jobs/${id}/failure`, { method: 'POST' });
    },
  };
}
