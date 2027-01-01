import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SERVER = join(import.meta.dirname, '..');

const sources = readdirSync(SERVER, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'),
);

describe('the server calls for a ranking', () => {
  it('are all built by the shared builder', () => {
    const callers = sources.filter((file) =>
      readFileSync(join(SERVER, file), 'utf8').includes('highlightsRequestUrl('),
    );
    expect(callers).toContain(join('plugins', 'feed.ts'));

    const byHand = sources.filter((file) =>
      /new URL\(\s*['"`][^'"`]*\/api\/highlights|searchParams\.set\(\s*['"`]list['"`]/.test(
        readFileSync(join(SERVER, file), 'utf8'),
      ),
    );
    expect(byHand).toEqual([]);
  });
});
