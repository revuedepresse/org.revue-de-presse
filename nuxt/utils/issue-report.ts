// What a page reports when something goes wrong on it.
//
// A phone shows no console, so a fault met while reading on one is invisible
// unless the page says so itself. This shapes that report; the plugin that
// listens and the route that writes it down carry no decisions.

export const ISSUE_TEXT_LIMIT = 2000;

export type IssueKind = 'error' | 'rejection' | 'warning';

export type Issue = {
  kind: IssueKind;
  message: string;
  name?: string;
  stack?: string;
  at: string;
  page: string;
  agent: string;
  viewport: string;
};

export type IssueSeen = {
  at: string;
  page: string;
  agent: string;
  viewport: { width: number; height: number };
};

export type IssueSource = {
  kind: IssueKind;
  error?: unknown;
  message?: string;
};

const cut = (text: string): string =>
  text.length > ISSUE_TEXT_LIMIT ? text.slice(0, ISSUE_TEXT_LIMIT) : text;

const messageOf = (source: IssueSource): string => {
  if (source.error instanceof Error) return source.error.message;
  if (typeof source.error === 'string' && source.error) return source.error;
  if (source.message) return source.message;
  if (source.error !== undefined && source.error !== null) return String(source.error);
  return 'Unknown error';
};

export const issueFrom = (source: IssueSource, seen: IssueSeen): Issue => {
  const error = source.error instanceof Error ? source.error : undefined;
  return {
    kind: source.kind,
    message: cut(messageOf(source)),
    ...(error?.name ? { name: error.name } : {}),
    ...(error?.stack ? { stack: cut(error.stack) } : {}),
    at: seen.at,
    page: seen.page,
    agent: seen.agent,
    viewport: `${seen.viewport.width}×${seen.viewport.height}`,
  };
};

/** The most one report may weigh, and the log that gathers them, in bytes. */
export const MOST_REPORTED = 32 * 1024;
export const MOST_LOGGED = 10 * 1024 * 1024;

const KINDS: readonly IssueKind[] = ['error', 'rejection', 'warning'];

const textOf = (value: unknown): string => (typeof value === 'string' ? cut(value) : '');

/** The report a request carries: what a report holds, and nothing beside it. */
export const issueReceived = (body: unknown): Issue | undefined => {
  if (typeof body !== 'object' || body === null) return undefined;

  const said = new Map<string, unknown>(Object.entries(body));
  const kind = KINDS.find((known) => known === said.get('kind'));
  if (kind === undefined) return undefined;

  const name = textOf(said.get('name'));
  const stack = textOf(said.get('stack'));
  return {
    kind,
    message: textOf(said.get('message')),
    ...(name === '' ? {} : { name }),
    ...(stack === '' ? {} : { stack }),
    at: textOf(said.get('at')),
    page: textOf(said.get('page')),
    agent: textOf(said.get('agent')),
    viewport: textOf(said.get('viewport')),
  };
};
