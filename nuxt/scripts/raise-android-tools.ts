#!/usr/bin/env -S tsx
/**
 * Raise the Android Gradle plugin and Gradle of a generated project.
 *
 * Usage: tsx scripts/raise-android-tools.ts <project-dir> <plugin-floor> <gradle-floor>
 *
 * Changes nothing already at or above the floors, so it is safe to run after
 * every `bubblewrap update`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { withGradleFloor, withPluginFloor, withResValues } from '../utils/gradle-overrides';

const [project, pluginFloor, gradleFloor] = process.argv.slice(2);

if (project === undefined || pluginFloor === undefined || gradleFloor === undefined) {
  process.stderr.write('usage: raise-android-tools.ts <project-dir> <plugin> <gradle>\n');
  process.exit(2);
}

const rewrite = (path: string, change: (source: string) => string): void => {
  const file = join(project, path);
  const source = readFileSync(file, 'utf8');
  const changed = change(source);

  if (changed !== source) {
    writeFileSync(file, changed);
    process.stdout.write(`✓ raised the build tools in ${file}\n`);
  }
};

try {
  rewrite('build.gradle', (source) => withPluginFloor(source, pluginFloor));
  rewrite('gradle/wrapper/gradle-wrapper.properties', (source) =>
    withGradleFloor(source, gradleFloor),
  );
  rewrite('gradle.properties', withResValues);
} catch (failure) {
  process.stderr.write(`  ${failure instanceof Error ? failure.message : String(failure)}\n`);
  process.exit(1);
}
