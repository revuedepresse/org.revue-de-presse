import { describe, expect, it, vi } from 'vitest';

vi.mock('proper-lockfile', () => {
  throw new Error('proper-lockfile loaded on the default path');
});
vi.mock('node:sqlite', () => {
  throw new Error('node:sqlite loaded on the default path');
});

describe('the default thread adapters', () => {
  it('loads publishing without either library adapter', async () => {
    await expect(import('./publishThread.ts')).resolves.toBeDefined();
    await expect(import('./postDailyThread.ts')).resolves.toBeDefined();
  });
});
