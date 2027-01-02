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

/** The setting under which readers' browsers report, rather than our own. */
export const FROM_READERS = 'readers';

const USUAL_SHARE = 0.05;

/** Whether this page load is among the share that reports; `draw` is from 0 up to 1. */
export const isAmongReporting = (share: string | number, draw: number): boolean => {
  const asked = share === '' ? Number.NaN : Number(share);

  return draw < (asked >= 0 && asked <= 1 ? asked : USUAL_SHARE);
};

/** What is kept of a fault a reader met: nothing that says who they are. */
export type ReaderIssue = Pick<Issue, 'kind' | 'message' | 'name' | 'stack' | 'viewport'> & {
  /** The path alone: a query can carry what a reader typed or was sent. */
  path: string;
  agent: string;
};

// Control characters, and the marks that reorder text, which could make one
// line of a log read as several or as something else.
const UNSEEN = /[\p{Cc}\p{Cf}\u2028\u2029]+/gu;
const ADDRESS_TAIL = /(\bhttps?:\/\/[^\s?#)]+)[?#][^\s):]*/gi;

export const plain = (text: string, most: number): string =>
  text.replace(ADDRESS_TAIL, '$1').replace(UNSEEN, ' ').trim().slice(0, most);

/** A report as it may be kept, or nothing where it is not one of a page of ours. */
export const readerIssue = (issue: Issue, host: string): ReaderIssue | undefined => {
  if (issue.kind === 'warning' || !URL.canParse(issue.page)) return undefined;

  const page = new URL(issue.page);
  if (page.host !== host.toLowerCase()) return undefined;
  if (!/^\d{1,5}×\d{1,5}$/.test(issue.viewport)) return undefined;

  return {
    kind: issue.kind,
    message: plain(issue.message, 500),
    ...(issue.name ? { name: plain(issue.name, 60) } : {}),
    ...(issue.stack
      ? { stack: issue.stack.split('\n').slice(0, 12).map((line) => plain(line, 200)).join(' | ') }
      : {}),
    path: plain(page.pathname, 300),
    agent: plain(issue.agent, 250),
    viewport: issue.viewport,
  };
};

const QUOTED = /"[^"]*"|`[^`]*`|“[^”]*”|«[^»]*»|(?<![\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu;
// The property a script failed to reach is named by the code, not by a value.
const PROPERTY = /\((reading|setting) '([\w$]{1,60})'\)/g;
const UUID = /\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi;

/**
 * What a fault has in common with others of its sort: its type and message,
 * without the values that vary. Nothing of the stack, whose file names and
 * positions change from one build to the next.
 */
export const patternOf = ({ name, message }: Pick<Issue, 'name' | 'message'>): string =>
  `${name ?? 'Error'}: ${message}`
    .replace(/\bhttps?:\/\/\S+|\/_nuxt\/\S+/gi, '<address>')
    .replace(PROPERTY, '($1 $2)')
    .replace(QUOTED, '<text>')
    .replace(UUID, '<id>')
    .replace(/\b(?=[a-z_]*\d)\w{8,}\b/gi, '<id>')
    .replace(/\d+(?:[.,]\d+)*/g, '<number>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);

// Faults of what a reader added to their browser, or of a script whose
// details the browser withholds, and one the browser raises for nothing.
const NOT_OURS = /(?:chrome|moz|safari-web|webkit-masked)-extension:|^Script error\.?$|ResizeObserver loop/;

const MOST_PER_PAGE = 5;

/** Whether a page should send a fault: ours, not said yet, and among the first. */
export const worthSaying = (): ((issue: Issue) => boolean) => {
  const said = new Set<string>();

  return (issue) => {
    const { kind, message, stack } = issue;
    if (kind === 'warning' || NOT_OURS.test(message) || NOT_OURS.test(stack ?? '')) return false;

    const pattern = patternOf(issue);
    if (said.has(pattern) || said.size >= MOST_PER_PAGE) return false;

    said.add(pattern);
    return true;
  };
};

/** How many reports are kept per stretch of time, and how many of one pattern. */
type Budget = { most: number; each: number; stretch: number };

/** `last` is kept too, and is the one that spends the budget. */
type Taken = 'kept' | 'last' | 'refused';

export const budgetOf = ({ most, each, stretch }: Budget) => {
  let from = Number.NEGATIVE_INFINITY;
  let spent = 0;
  // Holds only patterns something was kept of, so never more than `most`.
  const taken = new Map<string, number>();

  const isSpent = (now: number): boolean => {
    if (now - from >= stretch) {
      from = now;
      spent = 0;
      taken.clear();
    }
    return spent >= most;
  };

  const take = (pattern: string, now: number): Taken => {
    if (isSpent(now)) return 'refused';

    const already = taken.get(pattern) ?? 0;
    if (already >= each) return 'refused';

    taken.set(pattern, already + 1);
    spent += 1;
    return spent === most ? 'last' : 'kept';
  };

  return { isSpent, take };
};

/** The page a report names: the studio's address is not for the logs. */
export const pageToName = (href: string): string => href.replace(/^([^/]*\/\/[^/]*\/studio\/)[^?#]+/i, '$1-');
