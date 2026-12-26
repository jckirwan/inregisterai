/**
 * What one value from a key this site follows for itself does to it. The definition and the app state are followed by
 * `followDefinition`. Kept apart from the socket, the page and React, so the choice can be tested on its own.
 *
 * - `signal`: a key the site follows one by one, such as `changed:plans.list:<hash>`.
 * - `brands`: the brand stylesheet.
 * - `ignore`: any other key. A key the site no longer follows, such as a `changed:` key it let go of a moment ago, can
 *   still deliver one last value. It is never drawn.
 */
export type LiveMessage = 'signal' | 'brands' | 'ignore';

export const whatItIs = (key: string, follows: (key: string) => boolean): LiveMessage => {
  if (follows(key)) return 'signal';
  return key === 'brands' ? 'brands' : 'ignore';
};
