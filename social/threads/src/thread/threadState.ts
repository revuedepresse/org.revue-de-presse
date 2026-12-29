import { open, readFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'zod';
import { PUBLISHER_LISTS, type PublisherList } from '@revue-de-presse/social-shared/sidecar';

export class ThreadStateError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ThreadStateError';
  }
}

const EntrySchema = z.object({
  index: z.number().int().nonnegative(),
  containerId: z.string().min(1),
  postId: z.string().min(1).nullable(),
});

const RecordSchema = z.object({
  date: z.string().min(1),
  list: z.enum(PUBLISHER_LISTS as [PublisherList, ...PublisherList[]]),
  entries: z.array(EntrySchema),
  completedAt: z.string().nullable(),
});

// Never pruned: a day without a record is a day that may be published again.
const StateSchema = z.object({ version: z.literal(1), threads: z.array(RecordSchema) });

export type ThreadEntry = z.infer<typeof EntrySchema>;
export type ThreadRecord = z.infer<typeof RecordSchema>;
type State = z.infer<typeof StateSchema>;

// Only a missing file is an empty history.
async function readState(path: string): Promise<State> {
  let raw: string;
  try {
    raw = await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, threads: [] };
    throw new ThreadStateError(`cannot read ${path}`, { cause: err });
  }

  try {
    return StateSchema.parse(JSON.parse(raw));
  } catch (err) {
    throw new ThreadStateError(`${path} is not a thread state file`, { cause: err });
  }
}

async function syncToDisk(path: string, flags: string, content?: string): Promise<void> {
  const handle = await open(path, flags);
  try {
    if (content !== undefined) await handle.writeFile(content);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function writeState(path: string, state: State): Promise<void> {
  const tmp = `${path}.tmp`;
  await syncToDisk(tmp, 'w', JSON.stringify(state, null, 2));
  await rename(tmp, path);
  await syncToDisk(dirname(path), 'r');
}

const find = (state: State, date: string, list: PublisherList): ThreadRecord | undefined =>
  state.threads.find((record) => record.date === date && record.list === list);

// Callers must not run two updates of one file at once.
async function update(
  path: string,
  date: string,
  list: PublisherList,
  change: (record: ThreadRecord) => void,
): Promise<void> {
  const state = await readState(path);
  let record = find(state, date, list);
  if (record === undefined) {
    record = { date, list, entries: [], completedAt: null };
    state.threads.push(record);
  }
  change(record);
  await writeState(path, state);
}

export async function readThreadRecord(path: string, date: string, list: PublisherList): Promise<ThreadRecord | null> {
  return find(await readState(path), date, list) ?? null;
}

export async function rememberContainer(
  path: string,
  date: string,
  list: PublisherList,
  index: number,
  containerId: string,
): Promise<void> {
  await update(path, date, list, (record) => {
    if (record.entries.some((entry) => entry.index === index)) {
      throw new ThreadStateError(`post ${index} of ${list} ${date} already has a container`);
    }
    record.entries.push({ index, containerId, postId: null });
  });
}

export async function rememberPost(
  path: string,
  date: string,
  list: PublisherList,
  index: number,
  postId: string,
): Promise<void> {
  await update(path, date, list, (record) => {
    const entry = record.entries.find((known) => known.index === index);
    if (entry === undefined) {
      throw new ThreadStateError(`post ${index} of ${list} ${date} has no container`);
    }
    entry.postId = postId;
  });
}

export async function rememberCompletion(path: string, date: string, list: PublisherList): Promise<void> {
  await update(path, date, list, (record) => {
    record.completedAt = new Date().toISOString();
  });
}
