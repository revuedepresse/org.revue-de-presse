import { customStateStore } from './customStateStore.ts';
import type { StateStore } from './stateStore.ts';

export type StateStoreAdapter = 'custom' | 'sqlite';

export const defaultStateStore: StateStore = customStateStore;

export async function stateStoreFor(adapter: StateStoreAdapter = 'custom'): Promise<StateStore> {
  if (adapter === 'custom') return defaultStateStore;
  const { sqliteStateStore } = await import('./sqliteStateStore.ts');
  return sqliteStateStore;
}
