import { describe, expect, it } from 'vitest';
import { RenderArtifactError } from '../src/render/recordScroll.ts';
import { within } from '../src/render/within.ts';

describe('within', () => {
  it('hands back what arrives in time', async () => {
    await expect(within(Promise.resolve('there'), 1_000, 'the pictures')).resolves.toBe('there');
  });

  it('gives up on what never arrives, and says what it was waiting for', async () => {
    const waiting = within(new Promise<void>(() => {}), 20, 'the pictures');
    await expect(waiting).rejects.toThrow(RenderArtifactError);
    await expect(waiting).rejects.toThrow(/the pictures/);
  });
});
