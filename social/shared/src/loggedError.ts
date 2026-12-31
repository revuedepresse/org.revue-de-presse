import { stdSerializers } from 'pino';

const MASK = '[redacted]';

const NAMES = 'client[_-]?secret|(?:refresh|access|id|bearer)[_-]?token|password|authorization|api[_-]?key';
const NAMED_AFTER_A_CREDENTIAL = new RegExp(NAMES, 'i');
const QUOTED_CREDENTIAL = new RegExp(`((?:${NAMES})["']?\\s*[=:]\\s*["']?)(?!Bearer\\b)[^\\s"'&,;}]+`, 'gi');
const BEARER = /(\bBearer\s+)[^\s"',;}]+/gi;

const masked = (text: string): string =>
  text.replace(BEARER, `$1${MASK}`).replace(QUOTED_CREDENTIAL, `$1${MASK}`);

const isPlain = (value: unknown): boolean => value === null || typeof value !== 'object';

const plain = (value: unknown): unknown => (typeof value === 'string' ? masked(value) : value);

/**
 * What a log keeps of an error: its message, its stack and its plain fields.
 * An object hanging off it, such as an HTTP client's request, is left out.
 */
export function loggedError(err: unknown): unknown {
  if (isPlain(err)) return plain(err);

  const read = stdSerializers.err(err as Error);

  return Object.fromEntries(
    Object.entries(read).flatMap(([name, value]): [string, unknown][] => {
      if (NAMED_AFTER_A_CREDENTIAL.test(name)) return [[name, MASK]];
      if (isPlain(value)) return [[name, plain(value)]];
      if (name === 'aggregateErrors') return [[name, (value as unknown[]).map(loggedError)]];
      if (Array.isArray(value) && value.every(isPlain)) return [[name, value.map(plain)]];
      if (err instanceof Error && (err as unknown as Record<string, unknown>)[name] instanceof Error) {
        return [[name, loggedError(value)]];
      }

      return [];
    }),
  );
}
