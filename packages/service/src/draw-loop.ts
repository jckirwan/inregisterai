/**
 * The loop a drawing process runs: it is sent a page to draw and sends the HTML back.
 *
 * Drawing needs a browser-like document set up for the whole process, so it is kept in a process of its own.
 * The service's own process stays clean, and what the drawer prints can never land on the protocol's channel.
 */

/** What is sent to the drawing process. `options` is what the web target's server drawer takes. */
export interface DrawRequest {
  /** 0 hands over options to hold for every page after it, such as the definition, and is not answered. */
  readonly id: number;
  readonly options: Readonly<Record<string, unknown>>;
}

export type DrawReply = { readonly id: number; readonly html: string } | { readonly id: number; readonly error: string };

/** Answers every request with `render`, until the service closes the channel. */
export function serveDrawing(render: (options: Readonly<Record<string, unknown>>) => string): void {
  if (process.send === undefined) throw new Error('The drawing process must be started by the service.');
  let held: Readonly<Record<string, unknown>> = {};
  process.on('message', (request: DrawRequest) => {
    if (request.id === 0) {
      held = request.options;
      return;
    }
    let reply: DrawReply;
    try {
      // What is held wins, so a page's own options can never stand in for it.
      reply = { id: request.id, html: render({ ...request.options, ...held }) };
    } catch (problem) {
      reply = { id: request.id, error: problem instanceof Error ? problem.message : String(problem) };
    }
    process.send?.(reply);
  });
  process.on('disconnect', () => process.exit(0));
  process.send({ id: 0, html: 'ready' } satisfies DrawReply);
}
