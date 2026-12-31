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

/** app/build.gradle with unused resources dropped from the release build type. */
export function withShrunkResources(source: string): string {
  if (source.includes('shrinkResources')) {
    return source;
  }

  const minified = '            minifyEnabled true\n';
  if (!source.includes(minified)) {
    throw new Error('the release build type is not minified; resources left unshrunk');
  }

  return source.replace(minified, `${minified}            shrinkResources true\n`);
}

/** Whether a dotted version is lower than another, a missing part counting as 0. */
function isLower(found: string, floor: string): boolean {
  const left = found.split('.').map(Number);
  const right = floor.split('.').map(Number);

  for (let at = 0; at < Math.max(left.length, right.length); at += 1) {
    const difference = (left[at] ?? 0) - (right[at] ?? 0);
    if (difference !== 0) {
      return difference < 0;
    }
  }

  return false;
}

function raised(source: string, named: RegExp, floor: string, what: string): string {
  const found = named.exec(source);
  if (found?.[2] === undefined) {
    throw new Error(`no ${what} version found; nothing raised`);
  }

  return isLower(found[2], floor) ? source.replace(named, `$1${floor}`) : source;
}

/**
 * The root build.gradle with at least this Android Gradle plugin.
 *
 * jcenter() goes with it: Gradle 9 no longer knows that repository.
 */
export function withPluginFloor(source: string, floor: string): string {
  const plugin = /(com\.android\.tools\.build:gradle:)(\d+(?:\.\d+)+)/;

  return raised(source, plugin, floor, 'Android Gradle plugin').replaceAll(
    'jcenter()',
    'mavenCentral()',
  );
}

/** gradle-wrapper.properties with at least this Gradle. */
export function withGradleFloor(source: string, floor: string): string {
  return raised(source, /(distributions\/gradle-)(\d+(?:\.\d+)+)/, floor, 'Gradle');
}

const RES_VALUES = 'android.defaults.buildfeatures.resvalues';

/** gradle.properties allowing the resValue entries the template declares. */
export function withResValues(source: string): string {
  return source.includes(RES_VALUES) ? source : `${source.trimEnd()}\n${RES_VALUES}=true\n`;
}
