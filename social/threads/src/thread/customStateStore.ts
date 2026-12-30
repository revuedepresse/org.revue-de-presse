import type { StateStore } from './stateStore.ts';
import { readThreadRecord, rememberCompletion, rememberContainer, rememberPost } from './threadState.ts';

export const customStateStore: StateStore = {
  readThreadRecord,
  rememberContainer,
  rememberPost,
  rememberCompletion,
};
