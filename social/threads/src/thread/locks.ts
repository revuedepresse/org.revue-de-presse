import { customLock } from './customLock.ts';
import type { Lock } from './lock.ts';

export type LockAdapter = 'custom' | 'proper-lockfile';

export const defaultLock: Lock = customLock;

export async function lockFor(adapter: LockAdapter = 'custom'): Promise<Lock> {
  if (adapter === 'custom') return defaultLock;
  const { properLockfileLock } = await import('./properLockfileLock.ts');
  return properLockfileLock;
}
