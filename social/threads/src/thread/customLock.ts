import type { Lock } from './lock.ts';
import { withThreadLock } from './threadLock.ts';

export const customLock: Lock = { withLock: withThreadLock };
