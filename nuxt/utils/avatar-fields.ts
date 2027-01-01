import { PICTURE_HOST, pathOnHost } from '@revue-de-presse/addresses/bluesky-hosts';

/** The keys under which a stored list records a picture of an account. */
export const AVATAR_KEYS = ['avatar', 'avatarUrl', 'authorAvatar'] as const;

type Node = unknown;

/**
 * Calls back with every (handle, address) pair a tree records, so that a
 * picture is checked wherever it is written rather than under one name.
 */
export const avatarsIn = (
  node: Node,
  seen: (handle: string, avatar: string) => void,
): void => {
  if (Array.isArray(node)) {
    for (const one of node) avatarsIn(one, seen);

    return;
  }

  if (node === null || typeof node !== 'object') return;

  const entry = node as Record<string, unknown>;
  const handle = entry.handle ?? entry.authorHandle;

  if (typeof handle === 'string') {
    for (const key of AVATAR_KEYS) {
      const at = entry[key];

      if (typeof at === 'string' && at !== '') seen(handle, at);
    }
  }

  for (const one of Object.values(entry)) avatarsIn(one, seen);
};

const AVATAR_PATH =
  /^\/img\/avatar(?:_thumbnail)?\/plain\/did:[a-z0-9]+:[\w.:-]+\/[\w@.-]+$/;

/** An address of a picture of an account, or nothing when it is any other. */
export const avatarAddress = (value: unknown): string | undefined =>
  typeof value === 'string' && AVATAR_PATH.test(pathOnHost(PICTURE_HOST, value) ?? '') ? value : undefined;

/** A stored file with each address replaced where it is a value of its own. */
export const repointed = (file: string, swap: ReadonlyMap<string, string>): string => {
  let now = file;
  for (const [from, to] of swap) {
    now = now.split(JSON.stringify(from)).join(JSON.stringify(to));
  }

  return now;
};
