// One change to the address, with the path left exactly as it is.
//
// Vue Router resolves a replace that names only a query against the matched
// route record, not against the address in the bar. Under an alias those
// differ, and the reader is moved to the other one.

// What the router's own LocationQuery holds.
type QueryValue = string | null | (string | null)[] | undefined;

export const sameAddressWith = (
  path: string,
  query: Record<string, QueryValue>,
  change: Record<string, string | undefined>,
): { path: string; query: Record<string, QueryValue> } => {
  const next: Record<string, QueryValue> = { ...query };
  for (const [key, value] of Object.entries(change)) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }

  return { path, query: next };
};
