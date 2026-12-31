import { describe, expect, it } from 'vitest';

import {
  namesProguardFile,
  withGradleFloor,
  withPluginFloor,
  withReleaseProguardRules,
  withResValues,
  withShrunkResources,
} from './gradle-overrides';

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

describe('shrinking the resources of the release build type', () => {
  it('asks for it once, with or without a rules file', () => {
    const pinned = withShrunkResources(withReleaseProguardRules(TEMPLATE, 'r.txt'));

    expect(pinned).toContain('minifyEnabled true\n            shrinkResources true\n');
    expect(withShrunkResources(pinned)).toBe(pinned);
    expect(withShrunkResources(TEMPLATE)).toContain('shrinkResources true');
  });

  it('refuses a build type that is not minified, which the plugin would reject', () => {
    expect(() => withShrunkResources('release {\n}\n')).toThrow(/not minified/);
  });
});

describe('raising the build tools', () => {
  const root = "repositories { jcenter() }\nclasspath 'com.android.tools.build:gradle:8.9.1'\n";
  const wrapper =
    'distributionUrl=https\\://services.gradle.org/distributions/gradle-8.11.1-bin.zip\n';

  it('raises a plugin below the floor and drops the repository Gradle 9 removed', () => {
    const pinned = withPluginFloor(root, '9.0.1');

    expect(pinned).toContain('com.android.tools.build:gradle:9.0.1');
    expect(pinned).toContain('mavenCentral()');
    expect(pinned).not.toContain('jcenter');
  });

  it('raises Gradle below the floor, keeping the rest of the address', () => {
    expect(withGradleFloor(wrapper, '9.1.0')).toBe(wrapper.replace('8.11.1', '9.1.0'));
  });

  it('leaves a template that has moved ahead alone, comparing numbers and not text', () => {
    const ahead = root.replace('8.9.1', '9.10.0').replace('jcenter', 'mavenCentral');

    expect(withPluginFloor(ahead, '9.9.0')).toBe(ahead);
    expect(withGradleFloor(wrapper, '8.9')).toBe(wrapper);
  });

  it('refuses a file that names no version', () => {
    expect(() => withPluginFloor('', '9.0.1')).toThrow(/Android Gradle plugin/);
    expect(() => withGradleFloor('', '9.1.0')).toThrow(/Gradle/);
  });

  it('allows resValue entries once', () => {
    const pinned = withResValues('android.useAndroidX=true');

    expect(pinned).toBe(
      'android.useAndroidX=true\nandroid.defaults.buildfeatures.resvalues=true\n',
    );
    expect(withResValues(pinned)).toBe(pinned);
  });
});
