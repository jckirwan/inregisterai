/** What Chromium says when a script is put into a sandboxed frame that may run none and that has no document yet. */
const BLOCKED_IN_FRAME = "Blocked script execution in 'about:blank' because the document's frame is sandboxed and the 'allow-scripts' permission is not set.";

/**
 * Whether a console error is the watcher's own doing. Standing in for the /live socket (`routeWebSocket`) beside an init
 * script makes the driver put scripts into every frame, and the sandboxed frame of an `ir-embed` that has not loaded yet
 * refuses them. A browser that is not driven so logs nothing on the same page. Only that exact message, and only while the
 * watcher stands in for the socket: the live site is watched without, and fails on it.
 */
export const isWatcherNoise = (text: string, standsInForSocket: boolean): boolean => standsInForSocket && text === BLOCKED_IN_FRAME;
