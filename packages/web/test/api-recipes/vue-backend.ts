/** A small local backend for the Vue API recipe's tests. It counts what it was sent, so a second copy of an answer would show. */
export function backend() {
  const seen: { method: string; path: string; search: string; body: string; type: string | null }[] = [];
  const aborted: string[] = [];
  const held: (() => void)[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      seen.push({ method: request.method, path: url.pathname, search: url.search, body: await request.clone().text(), type: request.headers.get('content-type') });
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,DELETE' };
      if (request.method === 'OPTIONS') {
        seen.pop();
        return new Response(null, { status: 204, headers: cors });
      }
      const refused = /^\/refuse\/(\d+)$/.exec(url.pathname);
      if (refused !== null) return Response.json({ why: 'no' }, { status: Number(refused[1]), headers: cors });
      if (url.pathname === '/slow') {
        request.signal.addEventListener('abort', () => aborted.push(url.search), { once: true });
        await new Promise<void>(resolve => held.push(resolve));
      }
      // The first of two calls answers last, so a mixed-up answer would show.
      const q = url.searchParams.get('q') ?? '';
      if (q === 'first') await Bun.sleep(20);
      return Response.json({ path: url.pathname, q, sent: request.method === 'POST' ? await request.json() : null }, { headers: cors });
    },
  });
  return {
    base: `http://localhost:${server.port}`,
    seen,
    aborted,
    release: (): void => held.splice(0).forEach(go => go()),
    stop: (): void => void server.stop(true),
  };
}
