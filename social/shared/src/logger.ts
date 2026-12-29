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

// Built at import, before a publisher has validated anything: it must not throw.
export const logger = createLogger({
  level: pino.levels.values[process.env.LOG_LEVEL ?? ''] === undefined ? 'info' : process.env.LOG_LEVEL,
});
