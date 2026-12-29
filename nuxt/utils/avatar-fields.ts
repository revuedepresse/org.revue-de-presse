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
