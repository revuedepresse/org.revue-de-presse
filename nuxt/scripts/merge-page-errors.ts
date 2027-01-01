// Reads a server log on its standard input and prints the page errors in it,
// merged by pattern, the most frequent first:
//
//   pnpm --silent errors:merge < server.log
//
// Counts are minimums: the site drops what goes over its limits.

import { createInterface } from 'node:readline';
import { described, merged, metIn, type Met } from '../utils/issue-merge';

const all: Met[] = [];
for await (const line of createInterface({ input: process.stdin })) {
  const met = metIn(line);
  if (met !== undefined) all.push(met);
}

const groups = merged(all);
console.log(`${all.length} page errors kept, ${groups.length} patterns`);
for (const group of groups) console.log(`\n${described(group)}`);
