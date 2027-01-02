// Proves which Bluesky account is in front of us, and keeps nothing of the
// authorisation that proved it.

import { NodeOAuthClient, type NodeSavedSession, type NodeSavedState } from '@atproto/oauth-client-node';
import metadata from '../../public/studio-client-metadata.json';

export type KeptState = { key: string; value: NodeSavedState };
export type Identity = { did: string; handle: string };

const HANDLE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}$/;
const ANY_ACCOUNT = 'https://bsky.social';
const PROFILE = 'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile';

/** Where to sign in, from what was typed: nothing leads to Bluesky's own page. */
export function accountFrom(typed: unknown): string | undefined {
  const handle = String(typed ?? '').trim().replace(/^@/, '').toLowerCase();
  if (handle === '') return ANY_ACCOUNT;

  return handle.length <= 253 && HANDLE.test(handle) ? handle : undefined;
}

function clientWith(kept: Map<string, NodeSavedState>): NodeOAuthClient {
  const sessions = new Map<string, NodeSavedSession>();

  return new NodeOAuthClient({
    clientMetadata: metadata as never,
    requestLock: async (_name, work) => work(),
    stateStore: {
      get: async (key) => kept.get(key),
      set: async (key, value) => void kept.set(key, value),
      del: async (key) => void kept.delete(key),
    },
    sessionStore: {
      get: async (key) => sessions.get(key),
      set: async (key, value) => void sessions.set(key, value),
      del: async (key) => void sessions.delete(key),
    },
  });
}

export async function startSignIn(account: string): Promise<{ url: string; kept: KeptState }> {
  const states = new Map<string, NodeSavedState>();
  const url = await clientWith(states).authorize(account, { scope: 'atproto', signal: AbortSignal.timeout(15_000) });
  const [[key, value]] = [...states] as [[string, NodeSavedState]];

  return { url: url.toString(), kept: { key, value } };
}

export async function finishSignIn(params: URLSearchParams, kept: KeptState): Promise<Identity> {
  const { session } = await clientWith(new Map([[kept.key, kept.value]])).callback(params);
  const did = session.did;
  await session.signOut().catch(() => undefined);

  const profile = await $fetch<{ did?: string; handle?: string }>(PROFILE, { query: { actor: did }, timeout: 5_000 });

  return { did, handle: profile.did === did && profile.handle ? profile.handle : 'handle.invalid' };
}
