import { statSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

import type { PublisherList } from '@revue-de-presse/social-shared/sidecar';

import {
  RecordSchema,
  ThreadStateError,
  type StateStore,
  type ThreadRecord,
} from './stateStore.ts';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS thread_records (
    date TEXT NOT NULL,
    list TEXT NOT NULL,
    completed_at TEXT,
    PRIMARY KEY (date, list)
  );
  CREATE TABLE IF NOT EXISTS thread_entries (
    date TEXT NOT NULL,
    list TEXT NOT NULL,
    entry_index INTEGER NOT NULL,
    container_id TEXT NOT NULL,
    post_id TEXT,
    PRIMARY KEY (date, list, entry_index)
  );
`;

function openStore(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  return db;
}

// Every record is validated on read; entries keep their insertion order.
function readRecords(db: DatabaseSync, path: string): ThreadRecord[] {
  const rows = db.prepare('SELECT date, list, completed_at FROM thread_records ORDER BY rowid').all();
  return rows.map((row) => {
    const entries = db.prepare(
      'SELECT entry_index, container_id, post_id FROM thread_entries WHERE date = ? AND list = ? ORDER BY rowid',
    ).all(row.date, row.list);
    try {
      return RecordSchema.parse({
        date: row.date,
        list: row.list,
        completedAt: row.completed_at,
        entries: entries.map((entry) => ({
          index: entry.entry_index,
          containerId: entry.container_id,
          postId: entry.post_id,
        })),
      });
    } catch (err) {
      throw new ThreadStateError(`${path} is not a thread state file`, { cause: err });
    }
  });
}

function writeRecord(db: DatabaseSync, record: ThreadRecord): void {
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO thread_records (date, list, completed_at) VALUES (?, ?, ?)
       ON CONFLICT (date, list) DO UPDATE SET completed_at = excluded.completed_at`,
    ).run(record.date, record.list, record.completedAt);
    db.prepare('DELETE FROM thread_entries WHERE date = ? AND list = ?').run(record.date, record.list);
    const insert = db.prepare(
      'INSERT INTO thread_entries (date, list, entry_index, container_id, post_id) VALUES (?, ?, ?, ?, ?)',
    );
    for (const entry of record.entries) {
      insert.run(record.date, record.list, entry.index, entry.containerId, entry.postId);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

type StoreReading = { records: ThreadRecord[]; missing: boolean };

// A missing database is empty history; an existing zero-byte file is corrupt.
// Reads open read-only and never create or migrate the file.
function readStore(path: string): StoreReading {
  let size: number;
  try {
    size = statSync(path).size;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { records: [], missing: true };
    throw new ThreadStateError(`cannot read ${path}`, { cause: err });
  }
  if (size === 0) throw new ThreadStateError(`${path} is not a thread state file`);

  let db: DatabaseSync;
  try {
    db = new DatabaseSync(path, { readOnly: true });
  } catch (err) {
    // SQLite reports CANTOPEN, not ENOENT, if the path disappears after stat.
    try {
      statSync(path);
    } catch (statErr) {
      if ((statErr as NodeJS.ErrnoException).code === 'ENOENT') return { records: [], missing: true };
    }
    throw new ThreadStateError(`cannot read ${path}`, { cause: err });
  }
  try {
    return { records: readRecords(db, path), missing: false };
  } catch (err) {
    if (err instanceof ThreadStateError) throw err;
    throw new ThreadStateError(`${path} is not a thread state file`, { cause: err });
  } finally {
    db.close();
  }
}

// Initialize a new database beside its final path, then rename it into place.
// A crash can leave the temporary file, but never a zero-byte final database.
async function createStore(path: string, record: ThreadRecord): Promise<void> {
  const temporary = `${path}.tmp`;
  await rm(temporary, { force: true });
  try {
    const db = openStore(temporary);
    try {
      writeRecord(db, record);
    } finally {
      db.close();
    }
    await rename(temporary, path);
  } catch (err) {
    await rm(temporary, { force: true });
    throw err;
  }
}

// Callers must not run two updates of one path at once.
async function update(
  path: string,
  date: string,
  list: PublisherList,
  change: (record: ThreadRecord) => void,
): Promise<void> {
  const reading = readStore(path);
  const record: ThreadRecord = reading.records.find((known) => known.date === date && known.list === list)
    ?? { date, list, entries: [], completedAt: null };
  change(record);

  if (reading.missing) {
    await createStore(path, record);
    return;
  }

  const db = openStore(path);
  try {
    writeRecord(db, record);
  } finally {
    db.close();
  }
}

export const sqliteStateStore: StateStore = {
  async readThreadRecord(path, date, list) {
    return readStore(path).records.find((record) => record.date === date && record.list === list) ?? null;
  },

  async rememberContainer(path, date, list, index, containerId) {
    await update(path, date, list, (record) => {
      if (record.entries.some((entry) => entry.index === index)) {
        throw new ThreadStateError(`post ${index} of ${list} ${date} already has a container`);
      }
      record.entries.push({ index, containerId, postId: null });
    });
  },

  async rememberPost(path, date, list, index, postId) {
    await update(path, date, list, (record) => {
      const entry = record.entries.find((known) => known.index === index);
      if (entry === undefined) {
        throw new ThreadStateError(`post ${index} of ${list} ${date} has no container`);
      }
      entry.postId = postId;
    });
  },

  async rememberCompletion(path, date, list) {
    await update(path, date, list, (record) => {
      record.completedAt = new Date().toISOString();
    });
  },
};
