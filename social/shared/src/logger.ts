import { pino, type Logger } from 'pino';

export type LoggerOptions = {
  /** Overrides LOG_LEVEL. TikTok passes its validated env value. */
  level?: string;
  /** Pretty-print through pino-pretty. Defaults to "not production". */
  pretty?: boolean;
  /** Only read when pretty printing. */
  colorize?: boolean;
};

export function createLogger(options: LoggerOptions = {}): Logger {
  const pretty = options.pretty ?? process.env.NODE_ENV !== 'production';

  return pino({
    level: options.level ?? process.env.LOG_LEVEL ?? 'info',
    ...(pretty
      ? { transport: { target: 'pino-pretty', options: { colorize: options.colorize ?? true } } }
      : {}),
  });
}

// Asked of pino, whose own rule on case is the one to follow.
function accepts(level: string): boolean {
  try {
    pino({ level });

    return true;
  } catch {
    return false;
  }
}

// Built at import, before a publisher has validated anything: it must not throw.
function sharedLogger(): Logger {
  const level = process.env.LOG_LEVEL;
  if (level === undefined || accepts(level)) return createLogger();

  const fallback = createLogger({ level: 'info' });
  fallback.warn(`LOG_LEVEL ${JSON.stringify(level)} is not a log level; logging at info`);

  return fallback;
}

export const logger = sharedLogger();
