/**
 * What can be learnt from a value that came off the network, or from
 * whatever a catch was handed.
 *
 * These take `unknown` on purpose. `unknown` is not `any` with a longer
 * name: it admits the value and refuses every use of it until something
 * here proves the shape. A payload nobody has parsed and an error nobody
 * has identified are the two places where that is the only honest type,
 * and these are the few lines that do the proving, once, for everyone.
 */

/**
 * How long a call to the API may take. It is not repeated from here: a slow
 * API asked twice is slower, and a reader's page asks again by itself.
 */
export const ONE_SHORT_TRY = { timeout: 3_000, retry: 0 } as const;

/** Whether a failure says that the API is in trouble, rather than the request. */
export const isTrouble = (status: number | undefined): boolean =>
  status === undefined || status === 429 || status >= 500;

/** The status an upstream error carries, wherever the client put it. */
export const statusOf = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;

  const carried = error as {
    statusCode?: unknown;
    status?: unknown;
    response?: { status?: unknown };
  };
  const found = carried.statusCode ?? carried.status ?? carried.response?.status;

  return typeof found === 'number' ? found : undefined;
};

/**
 * How a call failed, safe to show and to log: its message names the address
 * that was called, and an address can carry a credential.
 */
export const failureOf = (error: unknown): string => {
  const status = statusOf(error);

  return status === undefined ? 'no answer' : `status ${status}`;
};

/** What an upstream error says, when it says anything. */
export const messageOf = (error: unknown): string | undefined => {
  if (error instanceof Error) return error.message;

  return typeof error === 'string' ? error : undefined;
};

/**
 * The members of a Hydra collection, which states them under one of two
 * names depending on its version, and which may stand for nothing at all.
 */
export const membersOf = (body: unknown): unknown[] => {
  if (typeof body !== 'object' || body === null) return [];

  const collection = body as { 'hydra:member'?: unknown; member?: unknown };
  const members = collection['hydra:member'] ?? collection.member;

  return Array.isArray(members) ? members : [];
};

/**
 * The statuses an older payload stated directly, before the collection
 * form. A caller that finds no members falls back to these.
 */
export const legacyStatusesOf = <T>(body: unknown): T[] => {
  if (typeof body !== 'object' || body === null) return [];

  const { statuses } = body as { statuses?: unknown };

  return Array.isArray(statuses) ? (statuses as T[]) : [];
};

/**
 * A member shaped like the records we read: an object, which is the most
 * that can be asked when every field of one is optional.
 *
 * This is a predicate rather than an assertion because there is something
 * to check. Asserting the array's element type claimed each member was a
 * record; a string among them passed that claim and failed on first use.
 */
export const shapedLike = <T>(members: unknown[]): T[] =>
  members.filter(
    (member): member is T =>
      typeof member === 'object' && member !== null && !Array.isArray(member),
  );
