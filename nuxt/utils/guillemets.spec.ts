import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Every guillemet this codebase writes is set against its words with a
// no-break space, so a closing » never starts a line on its own.
const BREAKING = /(?:[ \t\r\n]»|«[ \t\r\n])/;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : walk(path);
    return /\.(ts|vue)$/.test(name) && !/\.spec\.ts$/.test(name) ? [path] : [];
  });

const sources = [join(__dirname, '.'), join(__dirname, '../components')].flatMap(walk);

describe('the French this app writes', () => {
  it('sets every guillemet against its words', () => {
    const offenders = sources.flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
        .flatMap((line, n) =>
          BREAKING.test(line.replace(/&nbsp;/g, '\u00a0')) ? [`${path}: ${line.trim()}`] : [],
        ),
    );
    expect(offenders).toEqual([]);
  });
});
