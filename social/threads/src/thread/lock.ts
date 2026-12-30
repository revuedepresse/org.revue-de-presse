export class ThreadLocked extends Error {
  constructor(lockPath: string) {
    super(`another run holds ${lockPath}`);
    this.name = 'ThreadLocked';
  }
}

/** Runs `work` alone against `lockPath`. `assertHeld` throws ThreadLocked once
 * another run has taken the lock over. */
export type Lock = {
  withLock<T>(lockPath: string, work: (assertHeld: () => Promise<void>) => Promise<T>): Promise<T>;
};
