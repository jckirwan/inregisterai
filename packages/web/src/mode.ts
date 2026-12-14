/**
 * Development or production, for the runtime's refusals (0051, 0053). In development, and in CI, a refusal stops with a
 * message, so the build or the test run fails. In production it is said once in the console and the page keeps drawing.
 */
export type RuntimeMode = 'development' | 'production';

/** The bundler's `process.env.NODE_ENV`, written out so a bundler replaces it. A browser with no bundler has no `process`. */
function bundlerMode(): string | undefined {
  try {
    return process.env.NODE_ENV;
  } catch {
    return undefined;
  }
}

/** The mode a call runs in: the one asked for, or the bundler's. With no bundler it is production. */
export function runtimeMode(asked?: RuntimeMode): RuntimeMode {
  if (asked !== undefined) return asked;
  const mode = bundlerMode();
  return mode === undefined || mode === 'production' ? 'production' : 'development';
}
