import { pino, type DestinationStream, type Logger } from 'pino';
import { loggedError } from './loggedError.ts';

export type LoggerOptions = {
  /** Overrides LOG_LEVEL. TikTok passes its validated env value. */
  level?: string;
  /** Pretty-print through pino-pretty. Defaults to "not production". */
  pretty?: boolean;
  /** Only read when pretty printing. */
  colorize?: boolean;
  /** Where the lines go when not pretty printing. Defaults to stdout. */
  destination?: DestinationStream;
};

export function createLogger(options: LoggerOptions = {}): Logger {
  const pretty = options.pretty ?? process.env.NODE_ENV !== 'production';

  const settings = {
    level: options.level ?? process.env.LOG_LEVEL ?? 'info',
    serializers: { err: loggedError },
  };
  if (pretty) {
    return pino({
      ...settings,
      transport: { target: 'pino-pretty', options: { colorize: options.colorize ?? true } },
    });
  }

  return options.destination ? pino(settings, options.destination) : pino(settings);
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
