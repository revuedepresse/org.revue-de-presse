import { open, readFile, rename } from 'node:fs/promises';

export class PublicationRecordError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PublicationRecordError';
  }
}

/** One run's publication, as the record keeps it. */
type Entry = {
  channel: string;
  list: string;
  date: string;
  reference: string;
  completedAt: string;
};

type State = { version: 1; published: Entry[] };

/** What one run sent out: a channel's day for one publisher list. */
export type Publication = { channel: string; list: string; date: string };

const isEntry = (value: unknown): value is Entry => {
  if (typeof value !== 'object' || value === null) return false;

  const entry = value as Record<string, unknown>;

  return (
    typeof entry.channel === 'string' && entry.channel.length > 0 &&
    typeof entry.list === 'string' && entry.list.length > 0 &&
    typeof entry.date === 'string' && entry.date.length > 0 &&
    typeof entry.reference === 'string' &&
    typeof entry.completedAt === 'string'
  );
};

const isState = (value: unknown): value is State => {
  if (typeof value !== 'object' || value === null) return false;

  const state = value as Record<string, unknown>;

  return state.version === 1 && Array.isArray(state.published) && state.published.every(isEntry);
};

const empty = (): State => ({ version: 1, published: [] });

async function readState(path: string): Promise<State> {
  let raw: string;

  try {
    raw = await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return empty();
    throw new PublicationRecordError(`cannot read ${path}`, { cause: err });
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new PublicationRecordError(`${path} is not a publication record`, { cause: err });
  }

  if (!isState(parsed)) throw new PublicationRecordError(`${path} is not a publication record`);

  return parsed;
}

async function syncToDisk(path: string, flags: string, content?: string): Promise<void> {
  const handle = await open(path, flags);

  try {
    if (content !== undefined) await handle.writeFile(content, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function writeState(path: string, state: State): Promise<void> {
  const staged = `${path}.tmp`;

  await syncToDisk(staged, 'w', `${JSON.stringify(state, null, 2)}\n`);
  await rename(staged, path);
}

const matches = (entry: { channel: string; list: string; date: string }, what: Publication): boolean =>
  entry.channel === what.channel && entry.list === what.list && entry.date === what.date;

export async function alreadyPublished(path: string, what: Publication): Promise<boolean> {
  const state = await readState(path);

  return state.published.some((entry) => matches(entry, what));
}

export async function publicationReference(path: string, what: Publication): Promise<string | null> {
  const state = await readState(path);

  return state.published.find((entry) => matches(entry, what))?.reference ?? null;
}

export async function recordPublication(
  path: string,
  what: Publication,
  reference: string,
  options: { again?: boolean } = {},
): Promise<void> {
  const state = await readState(path);
  const known = state.published.findIndex((entry) => matches(entry, what));

  if (known >= 0 && !options.again) return;

  const entry = { ...what, reference, completedAt: new Date().toISOString() };

  if (known >= 0) state.published[known] = entry;
  else state.published.push(entry);

  await writeState(path, state);
}
