#!/usr/bin/env -S tsx
/**
 * Print what a built .aab says about itself, as shell-readable lines.
 *
 * Usage: tsx scripts/read-bundle-facts.ts <bundle.aab>
 *
 * One invocation answers every fact, so twa.sh pays the startup once. A fact
 * the bundle does not carry is printed empty rather than omitted, so the
 * caller's `read` always sees the same fields.
 */
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

import { bundleFacts } from '../utils/android-bundle';

const bundle = process.argv[2];

if (bundle === undefined) {
  process.stderr.write('usage: read-bundle-facts.ts <bundle.aab>\n');
  process.exit(2);
}

try {
  const facts = bundleFacts(readFileSync(bundle), inflateRawSync);

  process.stdout.write(`targetSdkVersion=${facts.targetSdkVersion ?? ''}\n`);
  process.stdout.write(`versionCode=${facts.versionCode ?? ''}\n`);
  process.stdout.write(`r8Optimised=${facts.r8Optimised ?? ''}\n`);
  process.stdout.write(`resourcesOptimised=${facts.resourcesOptimised ?? ''}\n`);
} catch (failure) {
  process.stderr.write(`${bundle}: ${(failure as Error).message}\n`);
  process.exit(1);
}
