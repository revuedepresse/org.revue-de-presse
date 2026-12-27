/** The release block bubblewrap's template emits, which carries no rules file. */
const RELEASE_WITHOUT_RULES = '        release {\n            minifyEnabled true\n        }\n';

/** Whether app/build.gradle already names a rules file for R8. */
export function namesProguardFile(source: string): boolean {
  return source.includes('getDefaultProguardFile');
}

/**
 * app/build.gradle with a rules file named in its release build type.
 *
 * AGP falls back to proguard-android.txt when none is named, and that variant
 * carries -dontoptimize, so R8 shrinks and obfuscates without optimising.
 * Throws rather than returning the source unchanged: a silent no-op here is
 * the failure this is meant to catch.
 */
export function withReleaseProguardRules(source: string, rulesFile: string): string {
  const named = rulesFile.trim();

  if (named === '') {
    throw new Error('no rules file named; refusing to write getDefaultProguardFile()');
  }
  if (!source.includes(RELEASE_WITHOUT_RULES)) {
    throw new Error('the release build type is not the shape this expects; R8 left unoptimised');
  }

  const replacement =
    '        release {\n' +
    '            minifyEnabled true\n' +
    `            proguardFiles getDefaultProguardFile('${named}')\n` +
    '        }\n';

  return source.replace(RELEASE_WITHOUT_RULES, replacement);
}
