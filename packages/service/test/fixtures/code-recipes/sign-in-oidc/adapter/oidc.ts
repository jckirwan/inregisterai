/** A fixture: gives the token the site's own store holds for a session. */
export function oidcToken(store: ReadonlyMap<string, string>) {
  return (session: string): Promise<string | undefined> => Promise.resolve(store.get(session));
}
