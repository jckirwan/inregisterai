/**
 * The loop a drawing process runs: it is sent a page to draw and sends the HTML back.
 *
 * Drawing needs a browser-like document set up for the whole process, so it is kept in a process of its own.
 * The service's own process stays clean, and what the drawer prints can never land on the protocol's channel.
 */

/** What is sent to the drawing process. `options` is what the web target's server drawer takes. */
export interface DrawRequest {
  readonly id: number;
  readonly options: Readonly<Record<string, unknown>>;
}

export type DrawReply = { readonly id: number; readonly html: string } | { readonly id: number; readonly error: string };

/** Answers every request with `render`, until the service closes the channel. */
export function serveDrawing(render: (options: Readonly<Record<string, unknown>>) => string): void {
  if (process.send === undefined) throw new Error('The drawing process must be started by the service.');
  process.on('message', (request: DrawRequest) => {
    let reply: DrawReply;
    try {
      reply = { id: request.id, html: render(request.options) };
    } catch (problem) {
      reply = { id: request.id, error: problem instanceof Error ? problem.message : String(problem) };
    }
    process.send?.(reply);
  });
  process.on('disconnect', () => process.exit(0));
  process.send({ id: 0, html: 'ready' } satisfies DrawReply);
}
