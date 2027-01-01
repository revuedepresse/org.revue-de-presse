// Gathers the page errors a log holds, one group per fingerprint.

import { patternOf, plain } from './issue-report';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Fields = { [key: string]: Json };

export type Met = {
  fingerprint: string;
  pattern: string;
  message: string;
  path: string;
  stack: string;
  time: number;
};

export type Group = {
  fingerprint: string;
  pattern: string;
  count: number;
  first: number;
  last: number;
  paths: Map<string, number>;
  messages: Map<string, number>;
  stacks: Map<string, number>;
};

const fieldsOf = (value: Json | undefined): Fields | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined;

const parsed = (text: string): Fields | undefined => {
  try {
    const value: Json = JSON.parse(text);
    return fieldsOf(value);
  } catch {
    return undefined;
  }
};

const textOf = (value: Json | undefined): string =>
  typeof value === 'string' ? plain(value, 3_000) : '';

/** The page error a line holds, whether bare, after a prefix, or wrapped in the host's own JSON. */
export const metIn = (line: string, depth = 0): Met | undefined => {
  const opens = line.indexOf('{');
  const entry = opens === -1 ? undefined : parsed(line.slice(opens));
  if (entry === undefined) return undefined;

  const error = fieldsOf(entry.pageError);
  if (error === undefined) {
    const wrapped = entry.message ?? entry.msg;
    return typeof wrapped === 'string' && depth < 2 ? metIn(wrapped, depth + 1) : undefined;
  }

  const fingerprint = textOf(error.fingerprint);
  if (fingerprint === '' || typeof entry.time !== 'number') return undefined;

  const message = textOf(error.message);
  return {
    fingerprint,
    pattern: patternOf({ name: textOf(error.name) || undefined, message }),
    message,
    path: textOf(error.path),
    stack: textOf(error.stack),
    time: entry.time,
  };
};

const addTo = (counts: Map<string, number>, what: string): void => {
  if (what !== '') counts.set(what, (counts.get(what) ?? 0) + 1);
};

/** The groups, the most frequent first. */
export const merged = (all: Iterable<Met>): Group[] => {
  const groups = new Map<string, Group>();

  for (const met of all) {
    const group = groups.get(met.fingerprint) ?? {
      fingerprint: met.fingerprint,
      pattern: met.pattern,
      count: 0,
      first: met.time,
      last: met.time,
      paths: new Map(),
      messages: new Map(),
      stacks: new Map(),
    };
    group.count += 1;
    group.first = Math.min(group.first, met.time);
    group.last = Math.max(group.last, met.time);
    addTo(group.paths, met.path);
    addTo(group.messages, met.message);
    addTo(group.stacks, met.stack);
    groups.set(met.fingerprint, group);
  }

  return [...groups.values()].sort((a, b) => b.count - a.count || b.last - a.last);
};

const listed = (title: string, counts: Map<string, number>, most: number): string[] => {
  const sorted = [...counts].sort(([, a], [, b]) => b - a);
  const shown = sorted.slice(0, most).map(([what, count]) => `    ${count}× ${what.replaceAll(' | ', '\n       ')}`);
  const left = sorted.length - shown.length;

  return [`  ${title} (${sorted.length})`, ...shown, ...(left > 0 ? [`    and ${left} more`] : [])];
};

const when = (time: number): string => {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? 'unknown' : date.toISOString();
};

export const described = (group: Group): string =>
  [
    `${group.fingerprint}  at least ${group.count}×  ${group.pattern}`,
    `  first ${when(group.first)}, last ${when(group.last)}`,
    ...listed('pages', group.paths, 5),
    ...listed('messages', group.messages, 3),
    ...listed('stacks', group.stacks, 3),
  ].join('\n');
