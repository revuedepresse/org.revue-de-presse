// The French pages live under pages/fr-FR/, but their addresses only wear
// that prefix once the edition flag is set. So every French route answers at
// both spellings and the redirect middleware decides which one is canonical:
// a route file cannot read an environment variable, and a redirect cannot
// serve a page that no route defines.

const PREFIX = '/fr-FR';

/** The address a prefixed route also answers at, or undefined for others. */
export const unprefixedAlias = (path: string): string | undefined => {
  if (path === PREFIX) return '/';
  if (!path.startsWith(`${PREFIX}/`)) return undefined;
  return path.slice(PREFIX.length);
};

type RouteLike = { path: string; alias?: string | string[] };

const aliasesOf = (route: RouteLike): string[] =>
  route.alias === undefined ? [] : Array.isArray(route.alias) ? route.alias : [route.alias];

/**
 * Gives every French route its unprefixed address as an alias.
 *
 * Only top-level routes are touched: a child's path is relative to its
 * parent, and vue-router matches a child under the parent's alias too, so
 * aliasing the parent covers the whole subtree.
 */
export const addUnprefixedAliases = (routes: RouteLike[]): RouteLike[] => {
  for (const route of routes) {
    const alias = unprefixedAlias(route.path);
    if (alias === undefined) continue;

    const already = aliasesOf(route);
    if (already.includes(alias)) continue;

    route.alias = [...already, alias];
  }

  return routes;
};
