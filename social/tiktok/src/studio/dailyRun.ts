import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const LONGEST_MS = 45 * 60_000;
const markIn = (directory: string): string => join(directory, '.daily-run');

export async function startDailyRun(directory: string): Promise<void> {
  await mkdir(directory, { recursive: true });
  await writeFile(markIn(directory), '');
}

export const endDailyRun = (directory: string): Promise<void> => rm(markIn(directory), { force: true });

/** A mark older than the longest run was left by one that died. */
export async function dailyRunIsOn(directory: string, now = Date.now()): Promise<boolean> {
  const mark = await stat(markIn(directory)).catch(() => null);

  return mark !== null && now - mark.mtimeMs < LONGEST_MS;
}
