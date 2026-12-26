const OURS = [/^rdp-/, /^workbox-precache/];

const WORKER = '/sw.js';

/** The worker's address for one build: a new build is a new script to register. */
export function workerAddress(build: string): string {
  const named = build.trim();

  return named === '' ? WORKER : `${WORKER}?build=${encodeURIComponent(named)}`;
}

export function cachesToDiscard(names: readonly string[]): string[] {
  return names.filter((name) => OURS.some((ours) => ours.test(name)));
}

export type WorkerHost = {
  getRegistrations(): Promise<readonly { unregister(): Promise<boolean> }[]>;
};

export type CacheHost = {
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
};

export async function retireOfflineWorker(workers: WorkerHost, caches?: CacheHost): Promise<void> {
  const registrations = await workers.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));

  if (caches === undefined) return;

  const discarded = cachesToDiscard(await caches.keys());
  await Promise.all(discarded.map((name) => caches.delete(name)));
}

export function mayTakeOver(visibility: string, ready: boolean): boolean {
  return ready && visibility === 'hidden';
}

export function mayReload(visibility: string, alreadyReloading: boolean): boolean {
  return !alreadyReloading && visibility === 'hidden';
}
