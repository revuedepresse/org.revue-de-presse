/** Where the bundle keeps the manifest Play reads its API level from. */
export const MANIFEST_ENTRY = 'base/manifest/AndroidManifest.xml';

/** Where R8 records what it did, inside the bundle it produced. */
export const R8_METADATA_ENTRY = 'BUNDLE-METADATA/com.android.tools/r8.json';

const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const CENTRAL_FILE_HEADER = 0x02014b50;
const STORED = 0;
const ZIP64_SENTINEL = 0xffffffff;
const MAX_COMMENT = 0xffff;

/** Offset of the end-of-central-directory record, which a comment can precede. */
function endOfCentralDirectory(archive: Buffer): number {
  const floor = Math.max(0, archive.length - MAX_COMMENT - 22);

  for (let at = archive.length - 22; at >= floor; at -= 1) {
    if (archive.readUInt32LE(at) === END_OF_CENTRAL_DIRECTORY) {
      return at;
    }
  }

  throw new Error('not a zip archive: no end-of-central-directory record');
}

/**
 * One member of a zip archive, inflated.
 *
 * An .aab is a zip, and only two of its entries are ever needed, so the
 * central directory is walked rather than the whole archive unpacked. The
 * inflater is injected so this stays testable without zlib.
 */
export function readZipEntry(
  archive: Buffer,
  wanted: string,
  inflate: (deflated: Buffer) => Buffer,
): Buffer {
  const end = endOfCentralDirectory(archive);
  const target = Buffer.from(wanted, 'utf8');
  const count = archive.readUInt16LE(end + 10);
  let at = archive.readUInt32LE(end + 16);

  if (at === ZIP64_SENTINEL) {
    throw new Error('zip64 archive: the central directory is past the 4 GiB mark');
  }

  for (let seen = 0; seen < count; seen += 1) {
    if (archive.readUInt32LE(at) !== CENTRAL_FILE_HEADER) {
      throw new Error(`malformed central directory at entry ${seen}`);
    }

    const method = archive.readUInt16LE(at + 10);
    const compressed = archive.readUInt32LE(at + 20);
    const nameLength = archive.readUInt16LE(at + 28);
    const extraLength = archive.readUInt16LE(at + 30);
    const commentLength = archive.readUInt16LE(at + 32);
    const offset = archive.readUInt32LE(at + 42);

    if (archive.subarray(at + 46, at + 46 + nameLength).equals(target)) {
      // The local header repeats the name and extra fields at its own lengths.
      const from =
        offset + 30 + archive.readUInt16LE(offset + 26) + archive.readUInt16LE(offset + 28);
      const payload = archive.subarray(from, from + compressed);

      return method === STORED ? Buffer.from(payload) : inflate(Buffer.from(payload));
    }

    at += 46 + nameLength + extraLength + commentLength;
  }

  throw new Error(`no entry named ${wanted}`);
}

/** A protobuf varint, with the offset just past it. */
function varint(blob: Buffer, at: number): { value: number; next: number } {
  let value = 0;
  let shift = 0;
  let cursor = at;

  for (;;) {
    const byte = blob[cursor];
    if (byte === undefined) {
      throw new Error('varint runs past the end of the message');
    }

    value += (byte & 0x7f) * 2 ** shift;
    cursor += 1;

    if ((byte & 0x80) === 0) {
      return { value, next: cursor };
    }

    shift += 7;
    if (shift > 28) {
      throw new Error('varint wider than a 32-bit length');
    }
  }
}

/**
 * The value of an android: attribute of the bundle's manifest.
 *
 * The bundle keeps the manifest as aapt2 protobuf rather than binary XML, so
 * aapt2 cannot dump it. XmlAttribute holds the name in field 2 and the value
 * in field 3, and both are matched here as framed fields: a name that merely
 * appears in the byte stream, as one does in the string pool, is not a match.
 */
export function manifestAttribute(manifest: Buffer, wanted: string): string | undefined {
  const name = Buffer.from(wanted, 'utf8');

  for (let at = 0; at + 1 < manifest.length; at += 1) {
    if (manifest[at] !== 0x12) {
      continue;
    }

    let framed;
    try {
      framed = varint(manifest, at + 1);
    } catch {
      continue;
    }

    if (framed.value !== name.length) {
      continue;
    }
    if (!manifest.subarray(framed.next, framed.next + name.length).equals(name)) {
      continue;
    }

    const afterName = framed.next + name.length;
    if (manifest[afterName] !== 0x1a) {
      continue;
    }

    const value = varint(manifest, afterName + 1);

    return manifest.subarray(value.next, value.next + value.value).toString('utf8');
  }

  return undefined;
}

type R8Report = {
  options?: { isOptimizationsEnabled?: unknown };
  resourceOptimization?: { isOptimizedShrinkingEnabled?: unknown };
} | null;

/**
 * One switch of the metadata R8 itself wrote.
 *
 * undefined means the question could not be answered, which is not the same
 * answer as false and is never reported as one.
 */
function r8Switch(metadata: Buffer, pick: (report: R8Report) => unknown): boolean | undefined {
  try {
    const report: R8Report = JSON.parse(metadata.toString('utf8'));
    const enabled = pick(report);

    return typeof enabled === 'boolean' ? enabled : undefined;
  } catch {
    return undefined;
  }
}

/** Whether R8 optimised the bundle's code. */
export function r8Optimised(metadata: Buffer): boolean | undefined {
  return r8Switch(metadata, (report) => report?.options?.isOptimizationsEnabled);
}

/** Whether R8 shrank the bundle's resources along with its code. */
export function resourcesOptimised(metadata: Buffer): boolean | undefined {
  return r8Switch(metadata, (report) => report?.resourceOptimization?.isOptimizedShrinkingEnabled);
}

/** What the checks downstream of a build need to know about the bundle. */
export interface BundleFacts {
  targetSdkVersion?: string;
  versionCode?: string;
  r8Optimised?: boolean;
  resourcesOptimised?: boolean;
}

/** Every fact at once, so one read of the archive answers all of them. */
export function bundleFacts(
  archive: Buffer,
  inflate: (deflated: Buffer) => Buffer,
): BundleFacts {
  const manifest = readZipEntry(archive, MANIFEST_ENTRY, inflate);
  let metadata: Buffer | undefined;

  try {
    metadata = readZipEntry(archive, R8_METADATA_ENTRY, inflate);
  } catch {
    metadata = undefined;
  }

  return {
    targetSdkVersion: manifestAttribute(manifest, 'targetSdkVersion'),
    versionCode: manifestAttribute(manifest, 'versionCode'),
    r8Optimised: metadata && r8Optimised(metadata),
    resourcesOptimised: metadata && resourcesOptimised(metadata),
  };
}
