import { Client } from 'pg';
import { TIKTOK_ACCOUNTS, type TikTokAccount } from '../tiktokMentions.ts';
import type { Evidence } from './evidence.ts';

export type Verdict = {
  publisherHandle: string;
  username: string | null;
  official: boolean;
  evidenceUrl: string | null;
  reason: string;
  judgedBy: string;
  lastPostedOn?: string;
};

type Row = {
  publisher_handle: string;
  username: string | null;
  official: boolean;
  evidence_url: string | null;
  reason: string | null;
  last_posted_on: Date | string | null;
  gathered_at?: Date | string | null;
};

const SELECT_VETTED = `
  SELECT publisher_handle, username, official, evidence_url, reason, last_posted_on, gathered_at
  FROM tiktok_account
  WHERE official AND username IS NOT NULL
`;

function asIsoDate(value: Date | string | null): string | undefined {
  if (value === null) return undefined;
  return (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10);
}

export function accountsFromRows(rows: readonly Row[]): Record<string, TikTokAccount> {
  const accounts: Record<string, TikTokAccount> = {};
  for (const row of rows) {
    accounts[row.publisher_handle] = {
      username: row.username,
      verified: row.official,
      ...(row.evidence_url === null ? {} : { evidence: row.evidence_url }),
      ...(row.reason === null ? {} : { note: row.reason }),
      ...(asIsoDate(row.last_posted_on) === undefined
        ? {}
        : { lastPostedOn: asIsoDate(row.last_posted_on) as string }),
      ...(asIsoDate(row.gathered_at ?? null) === undefined
        ? {}
        : { confirmedOn: asIsoDate(row.gathered_at ?? null) as string }),
    };
  }
  return accounts;
}

// The committed map is the seed and the fallback: a database that cannot be
// reached must not silently drop every mention from a caption.
export async function loadAccounts(
  databaseUrl: string | undefined,
  onFallback?: (error: unknown) => void,
): Promise<Record<string, TikTokAccount>> {
  if (databaseUrl === undefined || databaseUrl === '') return TIKTOK_ACCOUNTS;

  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const { rows } = await client.query<Row>(SELECT_VETTED);
    return { ...TIKTOK_ACCOUNTS, ...accountsFromRows(rows) };
  } catch (error) {
    onFallback?.(error);
    return TIKTOK_ACCOUNTS;
  } finally {
    await client.end().catch(() => undefined);
  }
}

// Every publisher already judged is judged again, so no verdict outlives the
// evidence behind it when its publisher stops ranking.
export async function storedHandles(databaseUrl: string): Promise<string[]> {
  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const { rows } = await client.query<{ publisher_handle: string }>(
      'SELECT publisher_handle FROM tiktok_account',
    );
    return rows.map((row) => row.publisher_handle);
  } catch {
    return [];
  } finally {
    await client.end().catch(() => undefined);
  }
}

const UPSERT = `
  INSERT INTO tiktok_account
    (publisher_handle, username, official, evidence_url, reason, judged_by, judged_at,
     last_posted_on, evidence, gathered_at)
  VALUES ($1, $2, $3, $4, $5, $6, now(), $7, $8, now())
  ON CONFLICT (publisher_handle) DO UPDATE SET
    username = EXCLUDED.username,
    official = EXCLUDED.official,
    evidence_url = EXCLUDED.evidence_url,
    reason = EXCLUDED.reason,
    judged_by = EXCLUDED.judged_by,
    judged_at = EXCLUDED.judged_at,
    last_posted_on = EXCLUDED.last_posted_on,
    evidence = EXCLUDED.evidence,
    gathered_at = EXCLUDED.gathered_at
`;

export async function saveVerdicts(
  databaseUrl: string,
  verdicts: readonly { verdict: Verdict; evidence: Evidence }[],
): Promise<number> {
  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 10_000 });
  await client.connect();
  try {
    await client.query('BEGIN');
    for (const { verdict, evidence } of verdicts) {
      await client.query(UPSERT, [
        verdict.publisherHandle,
        verdict.username,
        verdict.official,
        verdict.evidenceUrl,
        verdict.reason,
        verdict.judgedBy,
        verdict.lastPostedOn ?? null,
        JSON.stringify(evidence),
      ]);
    }
    await client.query('COMMIT');
    return verdicts.length;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await client.end().catch(() => undefined);
  }
}
