import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { runWith } from './runCommand.ts';

describe('runWith', () => {
  it('hands an argument over as it is, whatever a shell would make of it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'run-with-'));
    const pasted = `https://example.org/?code=a$(touch ${dir}/owned)&state=\`touch ${dir}/owned\``;

    const { code, output } = await runWith(process.execPath, [
      '-e', 'console.log(process.argv[1])', pasted,
    ]);

    expect(code).toBe(0);
    expect(output.trim()).toBe(pasted);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('reports the code a command ended with', async () => {
    expect((await runWith(process.execPath, ['-e', 'process.exit(3)'])).code).toBe(3);
  });

  it('reports a command that is not there', async () => {
    expect((await runWith('no-such-command-here', [])).code).toBe(1);
  });
});
