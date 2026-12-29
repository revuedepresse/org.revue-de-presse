import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '../src/logger.ts';

// The three publishers decide "is this a terminal?" differently — two by
// NODE_ENV, TikTok by stdout.isTTY — and TikTok takes its level from a
// validated env object rather than process.env. The factory has to serve both
// without either changing what it logs today.
describe('createLogger', () => {
  it('takes the level it is given over the environment', () => {
    expect(createLogger({ level: 'warn' }).level).toBe('warn');
  });

  it('falls back to LOG_LEVEL, then to info', () => {
    const before = process.env.LOG_LEVEL;
    try {
      process.env.LOG_LEVEL = 'debug';
      expect(createLogger().level).toBe('debug');
      delete process.env.LOG_LEVEL;
      expect(createLogger().level).toBe('info');
    } finally {
      if (before === undefined) delete process.env.LOG_LEVEL;
      else process.env.LOG_LEVEL = before;
    }
  });

  it('builds a logger whether or not pretty printing is asked for', () => {
    expect(typeof createLogger({ pretty: false }).info).toBe('function');
    expect(typeof createLogger({ pretty: true, colorize: false }).info).toBe('function');
  });
});

// The instance bluesky and linkedin log through, built from LOG_LEVEL at import.
describe('the shared logger instance', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const importedWith = async (level: string): Promise<string> => {
    vi.stubEnv('LOG_LEVEL', level);
    vi.resetModules();

    return (await import('../src/logger.ts')).logger.level;
  };

  // A warning at import is written before anything here could watch for it.
  const outputOf = (level: string): string => spawnSync(
    process.execPath,
    ['--input-type=module', '-e', `await import('${new URL('../src/logger.ts', import.meta.url).href}')`],
    { env: { LOG_LEVEL: level, NODE_ENV: 'production' }, encoding: 'utf8' },
  ).stdout;

  it.each([
    ['DEBUG', 'debug'],
    ['Trace', 'trace'],
    ['WARN', 'warn'],
    ['ERROR', 'error'],
    ['FATAL', 'fatal'],
    ['silent', 'silent'],
  ])('takes LOG_LEVEL=%s as pino does', async (given, level) => {
    expect(await importedWith(given)).toBe(level);
    expect(outputOf(given)).toBe('');
  });

  // Importing must not throw, or a publisher never reaches its own validation.
  it.each(['verbose', ''])('logs at info and says so when pino refuses LOG_LEVEL="%s"', async (given) => {
    expect(await importedWith(given)).toBe('info');

    const warning = JSON.parse(outputOf(given)) as { level: number; msg: string };
    expect(warning.level).toBe(40);
    expect(warning.msg).toContain(`LOG_LEVEL ${JSON.stringify(given)}`);
  });
});
