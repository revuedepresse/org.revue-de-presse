/** What the network says of an account, beside what the sources page states. */
export type Account = { handle: string; avatar?: string };
export type Listed = { handle: string; picture: string };

export type Moved = {
  renamed: { from: string; to: string }[];
  repictured: { handle: string; from: string; to: string }[];
  missing: string[];
};

/** The account an avatar belongs to: `<did>/<picture>`. */
export const accountOf = (picture: string): string => picture.split('/')[0] ?? '';

/** An account keeps its identifier when its handle changes, so it is matched by that alone. */
export const movedSince = (listed: readonly Listed[], known: ReadonlyMap<string, Account>): Moved => {
  const moved: Moved = { renamed: [], repictured: [], missing: [] };

  for (const { handle, picture } of listed) {
    const now = known.get(accountOf(picture));

    if (now === undefined) {
      moved.missing.push(handle);
      continue;
    }
    if (now.handle !== handle) moved.renamed.push({ from: handle, to: now.handle });
    if (now.avatar !== undefined && now.avatar !== picture) {
      moved.repictured.push({ handle, from: picture, to: now.avatar });
    }
  }

  return moved;
};
