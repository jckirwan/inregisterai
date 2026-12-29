/** Imported before the server document in a browser's worker (0170): the few names of Node that happy-dom reads as it loads. */
const bare = globalThis as unknown as Record<string, unknown>;
bare['setImmediate'] ??= (run: () => void) => setTimeout(run, 0);
bare['clearImmediate'] ??= (id: number) => clearTimeout(id);
bare['process'] ??= { platform: 'linux', arch: 'x64', env: {}, argv: [], on: () => undefined, off: () => undefined, listenerCount: () => 0 };

export {};
