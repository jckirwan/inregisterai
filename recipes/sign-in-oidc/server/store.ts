/**
 * Where sign-ins and tokens are kept, on the server. Give your own, over the database your site already has. What it holds
 * is as good as a password: keep it private, encrypted where it rests, and out of your logs.
 *
 * Every function is one step in the database, so two copies of your server cannot both win:
 * - `get`: Redis `GET`.
 * - `set`: Redis `SET key value EX seconds`, with `NX` for 'absent' and `XX` for 'present'. False when nothing was written.
 * - `take`: Redis `GETDEL`. Reads and removes, so a value is taken once.
 *
 * Throw when the database cannot answer. Never answer `undefined` for that: it means "there is no such thing", and signs people out.
 */
export interface SignInStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, seconds: number, when?: 'absent' | 'present'): Promise<boolean>;
  take(key: string): Promise<string | undefined>;
}

/**
 * For development only: kept in this process, lost when it restarts, and not shared between copies of your server. It
 * refuses to start in production.
 */
export function developmentStore(): SignInStore {
  if (process.env['NODE_ENV'] === 'production') throw new Error('developmentStore() is for development only. Give the sign-in a store in your own database.');
  const kept = new Map<string, { readonly value: string; readonly until: number }>();
  const live = (key: string): string | undefined => {
    const found = kept.get(key);
    if (found !== undefined && found.until > Date.now()) return found.value;
    kept.delete(key);
    return undefined;
  };
  return {
    async get(key) {
      return live(key);
    },
    async set(key, value, seconds, when) {
      const there = live(key) !== undefined;
      if ((when === 'absent' && there) || (when === 'present' && !there)) return false;
      kept.set(key, { value, until: Date.now() + seconds * 1000 });
      return true;
    },
    async take(key) {
      const value = live(key);
      kept.delete(key);
      return value;
    },
  };
}
