import { openAsBlob } from 'node:fs';
import { Job } from './cards.ts';

export type Jobs = {
  claim: () => Promise<Job | null>;
  deliver: (job: Job, videoPath: string) => Promise<void>;
  fail: (job: Job) => Promise<void>;
};

export function jobsOf(opts: { baseUrl: string; workerKey: string; fetcher?: typeof fetch }): Jobs {
  const fetcher = opts.fetcher ?? fetch;

  async function call(path: string, init: RequestInit): Promise<Response> {
    const headers = { ...init.headers, authorization: `Bearer ${opts.workerKey}` };
    const answer = await fetcher(new URL(path, opts.baseUrl), { ...init, headers, signal: AbortSignal.timeout(120_000) });
    if (!answer.ok) {
      throw new Error(`${path} answered ${answer.status}`);
    }

    return answer;
  }

  return {
    async claim() {
      const answer = await call('/api/studio/jobs/claim', { method: 'POST' });

      return answer.status === 204 ? null : Job.parse(await answer.json());
    },
    async deliver({ id, claim }, videoPath) {
      await call(`/api/studio/jobs/${id}/video`, {
        method: 'PUT',
        headers: { 'content-type': 'video/mp4', 'x-studio-claim': claim },
        body: await openAsBlob(videoPath),
      });
    },
    async fail({ id, claim }) {
      await call(`/api/studio/jobs/${id}/failure`, { method: 'POST', headers: { 'x-studio-claim': claim } });
    },
  };
}
