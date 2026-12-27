import { describe, expect, it } from 'vitest';

import { namesProguardFile, withReleaseProguardRules } from './gradle-overrides';

const TEMPLATE = [
  'android {',
  '    buildTypes {',
  '        release {',
  '            minifyEnabled true',
  '        }',
  '    }',
  '}',
  '',
].join('\n');

describe('naming a rules file in the release build type', () => {
  it('writes the rules file bubblewrap left out', () => {
    const pinned = withReleaseProguardRules(TEMPLATE, 'proguard-android-optimize.txt');

    expect(pinned).toContain("proguardFiles getDefaultProguardFile('proguard-android-optimize.txt')");
    expect(pinned).toContain('minifyEnabled true');
  });

  it('keeps everything around the release block', () => {
    const pinned = withReleaseProguardRules(TEMPLATE, 'proguard-android-optimize.txt');

    expect(pinned.startsWith('android {\n    buildTypes {\n')).toBe(true);
    expect(pinned.trimEnd().endsWith('}')).toBe(true);
    expect(pinned.split('release {').length).toBe(2);
  });

  it('refuses an empty name rather than writing getDefaultProguardFile()', () => {
    expect(() => withReleaseProguardRules(TEMPLATE, '   ')).toThrow(/no rules file named/);
  });

  it('refuses a release block it does not recognise, rather than passing it through', () => {
    const changed = TEMPLATE.replace('minifyEnabled true', 'minifyEnabled false');

    expect(() => withReleaseProguardRules(changed, 'proguard-android-optimize.txt')).toThrow(
      /not the shape this expects/,
    );
  });

  it('tells a file that already names a rules file from one that does not', () => {
    expect(namesProguardFile(TEMPLATE)).toBe(false);
    expect(namesProguardFile(withReleaseProguardRules(TEMPLATE, 'r.txt'))).toBe(true);
  });
});
