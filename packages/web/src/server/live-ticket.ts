/**
 * Asks a hosted registry for the one-time code that opens a project's live socket (0025, 0123). For a server only: it is
 * given the project's key, which never goes to a browser and never into an address.
 */

/** The longest the registry may take to give a code. */
export const TICKET_WAIT = 10_000;

/** A code is letters, digits and the like. Anything else is not put into an address. */
const CODE = /^[A-Za-z0-9._~-]{1,200}$/;

/** The address the key is sent to: over TLS, or this machine. Throws, never naming the key, when it is neither. */
export function ticketAddress(registry: string): string {
  let url: URL | undefined;
  try {
    url = new URL(registry);
  } catch {
    // Said below, with the rest.
  }
  const here = url !== undefined && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
  if (url === undefined || url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '' || (url.protocol !== 'https:' && !(url.protocol === 'http:' && here))) throw new Error("The project's address needs https://, or http:// on this machine, with nothing after its path.");
  return `${registry.replace(/\/+$/, '')}/live-ticket`;
}

export async function askLiveTicket(registry: string, key: string, signal: AbortSignal, send: (input: string, init: RequestInit) => Promise<Response> = (input, init) => fetch(input, init)): Promise<string> {
  const address = ticketAddress(registry);
  // What the sending or the reading throws may name the key, so it is never passed on: only our own words are.
  const asked = async <T>(run: () => Promise<T>): Promise<T> => {
    try {
      return await run();
    } catch {
      throw new Error('the registry could not be asked');
    }
  };
  // A redirect is not followed: the key goes to the address the site named and nowhere else.
  const answered = await asked(() => send(address, { method: 'POST', headers: { authorization: `Bearer ${key}` }, redirect: 'manual', signal }));
  if (!answered.ok) throw new Error(`the registry answered ${answered.status} to the ask for a code`);
  const { ticket } = await asked(async () => (await answered.json()) as { ticket?: unknown });
  if (typeof ticket !== 'string' || !CODE.test(ticket) || ticket === key) throw new Error('the registry answered with no code');
  return ticket;
}
