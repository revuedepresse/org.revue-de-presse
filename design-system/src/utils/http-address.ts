/** An address a reader may be sent to, as it was written; nothing for anything else. */
export function httpAddress(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return undefined;

  try {
    return new URL(value).hostname === '' ? undefined : value;
  } catch {
    return undefined;
  }
}
