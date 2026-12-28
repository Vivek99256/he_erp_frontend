/**
 * Shared shape for the browser proxy's allow-list: a path pattern plus the HTTP methods Laravel actually
 * registers for paths it matches. See app/api/backend/[...path]/route.ts.
 */
export type AllowedRoute = { pattern: RegExp; methods: string[] };

/**
 * The common REST shape: GET+POST at the collection path, and (by default) PUT+DELETE at `/{id}` (numeric).
 * Pass itemMethods/collectionMethods to override either side when a resource's routes don't follow the default.
 */
export function crud(path: string, itemMethods: string[] = ['PUT', 'DELETE'], collectionMethods: string[] = ['GET', 'POST']): AllowedRoute[] {
  return [
    { pattern: new RegExp(`^${path}$`), methods: collectionMethods },
    { pattern: new RegExp(`^${path}/\\d+$`), methods: itemMethods },
  ];
}
