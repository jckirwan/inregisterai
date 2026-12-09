/**
 * A site's build, as one more subscriber to the registry.
 *
 * The web socket carries a change to every page that is open. A site that follows its registry still loads only the
 * blocks it was built with, and its first paint comes from its build. So every accepted change also asks the site's
 * host to build again, through the build hook the host gives out (Vercel, Netlify and Render all have one).
 *
 * Changes that land close together start one build, not one each: the hook is called once things have been quiet for
 * `quietFor` milliseconds. A call that fails is said in `log` and the next accepted change tries again. The hook's
 * address works like a key, so it is never written to the log.
 */

/** The one thing this needs from a registry: to hear about each accepted change. */
export interface Changes {
  subscribe(listener: (event: unknown) => void): () => void;
}

export interface RebuildOptions {
  /** How long to wait after the last accepted change before asking for a build. */
  readonly quietFor?: number;
  readonly log?: (line: string) => void;
  /** How the hook is called. Given in tests. */
  readonly post?: (url: string) => Promise<{ readonly ok: boolean; readonly status: number }>;
}

export interface Rebuilds {
  /** Stops listening. A build that is waiting is asked for now, so no accepted change is left unbuilt. */
  stop(): Promise<void>;
}

const post = async (url: string): Promise<{ ok: boolean; status: number }> => {
  const answer = await fetch(url, { method: 'POST' });
  return { ok: answer.ok, status: answer.status };
};

export function followBuilds(registry: Changes, hook: string, options: RebuildOptions = {}): Rebuilds {
  const quietFor = options.quietFor ?? 15_000;
  const log = options.log ?? (() => undefined);
  const call = options.post ?? post;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let changes = 0;

  const build = async (): Promise<void> => {
    waiting = undefined;
    const count = changes;
    changes = 0;
    if (count === 0) return;
    try {
      const answer = await call(hook);
      log(answer.ok ? `Asked the site to build again, for ${count} accepted change(s).` : `The site's build hook answered ${answer.status}. The next accepted change will try again.`);
    } catch (problem) {
      // A network error can quote the address it failed to reach. The address is taken out first.
      const said = (problem instanceof Error ? problem.message : String(problem)).split(hook).join('the hook');
      log(`The site's build hook could not be reached (${said}). The next accepted change will try again.`);
    }
  };

  const unsubscribe = registry.subscribe(() => {
    changes += 1;
    if (waiting !== undefined) clearTimeout(waiting);
    waiting = setTimeout(() => void build(), quietFor);
  });

  return {
    async stop() {
      unsubscribe();
      if (waiting !== undefined) clearTimeout(waiting);
      await build();
    },
  };
}
