#!/usr/bin/env -S tsx
/**
 * Name a rules file in the release build type of a generated app/build.gradle.
 *
 * Usage: tsx scripts/pin-release-rules.ts <app/build.gradle> <rules-file>
 *
 * Exits 0 having changed nothing when the file already names one, so it is
 * safe to run after every `bubblewrap update`.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { namesProguardFile, withReleaseProguardRules } from '../utils/gradle-overrides';

const [gradle, rulesFile] = process.argv.slice(2);

if (gradle === undefined || rulesFile === undefined) {
  process.stderr.write('usage: pin-release-rules.ts <app/build.gradle> <rules-file>\n');
  process.exit(2);
}

try {
  const source = readFileSync(gradle, 'utf8');

  if (namesProguardFile(source)) {
    process.exit(0);
  }

  writeFileSync(gradle, withReleaseProguardRules(source, rulesFile));
  process.stdout.write(`✓ pinned ${rulesFile} into the release build type of ${gradle}\n`);
} catch (failure) {
  process.stderr.write(`  ${(failure as Error).message}\n`);
  process.exit(1);
}
