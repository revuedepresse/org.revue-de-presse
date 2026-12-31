import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import {
  MANIFEST_ENTRY,
  R8_METADATA_ENTRY,
  bundleFacts,
  manifestAttribute,
  r8Optimised,
  resourcesOptimised,
  readZipEntry,
} from './android-bundle';

/** A protobuf length, as the wire writes it: one byte under 128, then two. */
function length(size: number): Buffer {
  return size < 128 ? Buffer.from([size]) : Buffer.from([(size & 0x7f) | 0x80, size >> 7]);
}

/** One XmlAttribute: name in field 2, value in field 3. */
function attribute(name: string, value: string): Buffer {
  const encodedName = Buffer.from(name, 'utf8');
  const encodedValue = Buffer.from(value, 'utf8');

  return Buffer.concat([
    Buffer.from([0x12]),
    length(encodedName.length),
    encodedName,
    Buffer.from([0x1a]),
    length(encodedValue.length),
    encodedValue,
  ]);
}

/** A zip holding the given entries, each deflated. */
function archiveOf(entries: Record<string, Buffer>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const [name, payload] of Object.entries(entries)) {
    const encodedName = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(payload);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(deflated.length, 18);
    local.writeUInt32LE(payload.length, 22);
    local.writeUInt16LE(encodedName.length, 26);
    locals.push(local, encodedName, deflated);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(deflated.length, 20);
    central.writeUInt32LE(payload.length, 24);
    central.writeUInt16LE(encodedName.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, encodedName);

    offset += local.length + encodedName.length + deflated.length;
  }

  const body = Buffer.concat(locals);
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(body.length, 16);

  return Buffer.concat([body, directory, end]);
}

describe('reading an entry out of a bundle', () => {
  it('inflates the entry it was asked for', () => {
    const archive = archiveOf({ 'a.txt': Buffer.from('first'), 'b.txt': Buffer.from('second') });

    expect(readZipEntry(archive, 'b.txt', inflateRawSync).toString()).toBe('second');
  });

  it('says which entry is missing rather than returning nothing', () => {
    const archive = archiveOf({ 'a.txt': Buffer.from('first') });

    expect(() => readZipEntry(archive, 'absent.txt', inflateRawSync)).toThrow(/absent\.txt/);
  });

  it('refuses a file that is not a zip', () => {
    expect(() => readZipEntry(Buffer.alloc(64), 'a.txt', inflateRawSync)).toThrow(/not a zip/);
  });
});

describe('reading a manifest attribute', () => {
  it('reads the value framed after the name', () => {
    const manifest = attribute('targetSdkVersion', '36');

    expect(manifestAttribute(manifest, 'targetSdkVersion')).toBe('36');
  });

  it('ignores the name where it only appears in the string pool', () => {
    const manifest = Buffer.concat([
      Buffer.from('pool noise naming targetSdkVersion without framing', 'utf8'),
      attribute('targetSdkVersion', '36'),
    ]);

    expect(manifestAttribute(manifest, 'targetSdkVersion')).toBe('36');
  });

  it('reads a value of 128 bytes or more, whose length spans two varint bytes', () => {
    const long = 'x'.repeat(200);

    expect(manifestAttribute(attribute('label', long), 'label')).toBe(long);
  });

  it('does not confuse an attribute with one whose name extends it', () => {
    const manifest = Buffer.concat([
      attribute('versionCodeMajor', '7'),
      attribute('versionCode', '32'),
    ]);

    expect(manifestAttribute(manifest, 'versionCode')).toBe('32');
  });

  it('answers undefined for an attribute the manifest does not carry', () => {
    expect(manifestAttribute(attribute('versionCode', '32'), 'targetSdkVersion')).toBeUndefined();
  });
});

describe('reading what R8 did', () => {
  it('reports the flag R8 wrote', () => {
    const on = Buffer.from(JSON.stringify({ options: { isOptimizationsEnabled: true } }));
    const off = Buffer.from(JSON.stringify({ options: { isOptimizationsEnabled: false } }));

    expect(r8Optimised(on)).toBe(true);
    expect(r8Optimised(off)).toBe(false);
  });

  it('separates "cannot tell" from "not optimised"', () => {
    expect(r8Optimised(Buffer.from('not json at all'))).toBeUndefined();
    expect(r8Optimised(Buffer.from('{"options":{}}'))).toBeUndefined();
  });
});

describe('reading whether the resources were shrunk with the code', () => {
  it('reports the switch, and nothing where R8 wrote none', () => {
    const on = { resourceOptimization: { isOptimizedShrinkingEnabled: true } };

    expect(resourcesOptimised(Buffer.from(JSON.stringify(on)))).toBe(true);
    expect(resourcesOptimised(Buffer.from('{"options":{}}'))).toBeUndefined();
  });
});

describe('the facts a built bundle answers for', () => {
  it('reads the manifest and the R8 metadata in one pass', () => {
    const archive = archiveOf({
      [MANIFEST_ENTRY]: Buffer.concat([
        attribute('targetSdkVersion', '36'),
        attribute('versionCode', '32'),
      ]),
      [R8_METADATA_ENTRY]: Buffer.from(
        JSON.stringify({
          options: { isOptimizationsEnabled: true },
          resourceOptimization: { isOptimizedShrinkingEnabled: true },
        }),
      ),
    });

    expect(bundleFacts(archive, inflateRawSync)).toEqual({
      targetSdkVersion: '36',
      versionCode: '32',
      r8Optimised: true,
      resourcesOptimised: true,
    });
  });

  it('still reports the manifest when R8 wrote no metadata', () => {
    const archive = archiveOf({ [MANIFEST_ENTRY]: attribute('targetSdkVersion', '36') });

    expect(bundleFacts(archive, inflateRawSync)).toEqual({
      targetSdkVersion: '36',
      versionCode: undefined,
      r8Optimised: undefined,
      resourcesOptimised: undefined,
    });
  });
});
