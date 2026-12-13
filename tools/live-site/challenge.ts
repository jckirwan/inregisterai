/**
 * What one page of `bun run live-site` saw, and how it is judged.
 *
 * A host's bot protection may answer the watcher's headless browser with a challenge in place of the page. On Vercel this
 * is platform mitigation: a request to `/.well-known/vercel/security/request-challenge`, then a 403 carrying the header
 * `x-vercel-mitigated: challenge`, and the browser's console error "Failed to load resource" for it. That says nothing
 * about the site, and a bypass rule cannot skip it on every plan, so such a page is not failed: it is reported as a warning,
 * "the host challenged the watcher, not checked", and skipped.
 *
 * Only what the challenge causes is set aside: the challenge request, a 403 on that page, the console's "Failed to load
 * resource" errors on that page, and nothing being drawn. Everything else still fails: a page error, any other 4xx or 5xx,
 * any other console error, and a page that drew something and then went blank.
 */

/** The path a Vercel challenge is asked for on. */
export const CHALLENGE_PATH = '/.well-known/vercel/security/request-challenge';
/** The header a Vercel response carries when platform mitigation stepped in. */
export const MITIGATED_HEADER = 'x-vercel-mitigated';

/** One thing a page saw. `text` is the line written when it fails. */
export type Seen =
  | { readonly kind: 'page-error'; readonly text: string }
  | { readonly kind: 'response'; readonly text: string; readonly status: number; readonly url: string; readonly mitigated?: string | undefined }
  | { readonly kind: 'request-failed'; readonly text: string; readonly url: string }
  | { readonly kind: 'console-error'; readonly text: string; readonly message: string }
  | { readonly kind: 'nothing-drawn'; readonly text: string }
  | { readonly kind: 'blank'; readonly text: string }
  | { readonly kind: 'other'; readonly text: string };

/** What one page comes to: lines that fail it, and, when the host challenged it, the warning that it was not checked. */
export interface Judged {
  readonly failures: readonly string[];
  readonly challenged: string | undefined;
}

const isChallengeUrl = (url: string): boolean => {
  try {
    return new URL(url).pathname === CHALLENGE_PATH;
  } catch {
    return false;
  }
};

/** Whether one thing seen is the host's challenge itself. */
export function isChallenge(seen: Seen): boolean {
  if (seen.kind === 'response') return (seen.mitigated !== undefined && seen.mitigated !== '') || isChallengeUrl(seen.url);
  if (seen.kind === 'request-failed') return isChallengeUrl(seen.url);
  return false;
}

/** Whether one thing seen follows from a challenge on the same page, so it says nothing about the site. */
function followsChallenge(seen: Seen): boolean {
  if (isChallenge(seen)) return true;
  if (seen.kind === 'response') return seen.status === 403;
  if (seen.kind === 'console-error') return seen.message.startsWith('Failed to load resource');
  return seen.kind === 'nothing-drawn';
}

/** Judges what one page saw. `label` names the page in the warning. */
export function judgePage(label: string, seen: readonly Seen[]): Judged {
  const challenged = seen.some(isChallenge);
  const failing = challenged ? seen.filter(one => !followsChallenge(one)) : seen;
  return {
    failures: failing.map(one => one.text),
    challenged: challenged ? `${label}: the host challenged the watcher, not checked` : undefined,
  };
}
