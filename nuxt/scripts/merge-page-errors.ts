// Reads a server log on its standard input and prints the page errors in it,
// merged by pattern, the most frequent first:
//
//   pnpm --silent errors:merge < server.log
//
// SOURCE_MAP_ORIGINS lists where to look for the scripts' source maps, separated
// by spaces; the site itself when it is not set.
//
// Counts are minimums: the site drops what goes over its limits.

import { createInterface } from 'node:readline';
import { SITE_ORIGIN } from '../utils/addresses';
import { described, merged, metIn, type Met } from '../utils/issue-merge';
import { groupInSource } from '../utils/issue-source';
import { mapsFrom } from './source-maps';

const all: Met[] = [];
for await (const line of createInterface({ input: process.stdin })) {
  const met = metIn(line);
  if (met !== undefined) all.push(met);
}

const groups = merged(all);
console.log(`${all.length} page errors kept, ${groups.length} patterns`);

const origins = (process.env.SOURCE_MAP_ORIGINS ?? '').split(/\s+/).filter((origin) => URL.canParse(origin));
const { mapOf, missing } = mapsFrom(origins.length > 0 ? origins : [SITE_ORIGIN]);
for (const group of groups) console.log(`\n${described(await groupInSource(group, mapOf))}`);
if (missing() > 0) console.log(`\nScripts without a source map, their frames left as built: ${missing()}`);
