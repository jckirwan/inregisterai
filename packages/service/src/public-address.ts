import { lookup } from 'node:dns/promises';
import { isAllowedHeader } from '@inregister/definition';
import { request as httpsRequest } from 'node:https';
import type { LookupAddress } from 'node:dns';

/**
 * Where the registry's gateway may send a site's token (record 0060): only to a public address. A host that is, or
 * resolves to, a loopback, private, link-local, shared, documentation, multicast or cloud metadata address is refused,
 * in every way an address can be written (IPv4, IPv6, IPv4 inside IPv6). The host is resolved once per request, every
 * address it gives is checked, and the connection is made to the checked address, so a name that answers differently
 * the second time (DNS rebinding) cannot get round the check. Redirects are never followed.
 */

/** The four bytes of an IPv4 address written as dotted decimal, or `undefined`. */
function v4Bytes(text: string): number[] | undefined {
  const parts = text.split('.');
  if (parts.length !== 4) return undefined;
  const bytes = parts.map(part => (/^(0|[1-9]\d{0,2})$/.test(part) ? Number(part) : NaN));
  return bytes.every(byte => Number.isInteger(byte) && byte >= 0 && byte <= 255) ? bytes : undefined;
}

/** The sixteen bytes of an IPv6 address, or `undefined`. */
function v6Bytes(text: string): number[] | undefined {
  let rest = text.startsWith('[') && text.endsWith(']') ? text.slice(1, -1) : text;
  // A zone (fe80::1%eth0) only names a link-local address, which is refused anyway.
  if (rest.includes('%')) return undefined;
  let tail: number[] = [];
  const lastColon = rest.lastIndexOf(':');
  if (rest.slice(lastColon + 1).includes('.')) {
    const v4 = v4Bytes(rest.slice(lastColon + 1));
    if (v4 === undefined) return undefined;
    tail = v4;
    rest = `${rest.slice(0, lastColon + 1)}0:0`;
  }
  const halves = rest.split('::');
  if (halves.length > 2) return undefined;
  const groups = (half: string | undefined): number[] | undefined => {
    if (half === undefined || half === '') return [];
    const out: number[] = [];
    for (const group of half.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return undefined;
      out.push(parseInt(group, 16));
    }
    return out;
  };
  const head = groups(halves[0]);
  const back = halves.length === 2 ? groups(halves[1]) : [];
  if (head === undefined || back === undefined) return undefined;
  const fill = 8 - head.length - back.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return undefined;
  const words = [...head, ...Array<number>(halves.length === 2 ? fill : 0).fill(0), ...back];
  const bytes = words.flatMap(word => [word >> 8, word & 0xff]);
  if (tail.length === 4) bytes.splice(12, 4, ...tail);
  return bytes;
}

function blockedV4([a = 0, b = 0, c = 0]: readonly number[]): boolean {
  return (
    a === 0 || // this network
    a === 10 || // private
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // shared address space
    (a === 169 && b === 254) || // link-local, and the cloud metadata address 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 0 && (c === 0 || c === 2)) || // protocol assignments, documentation
    (a === 192 && b === 88 && c === 99) || // 6to4 relay
    (a === 192 && b === 168) || // private
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) || // documentation
    (a === 203 && b === 0 && c === 113) || // documentation
    a >= 224 // multicast, reserved, broadcast
  );
}

/** True for any address the gateway must never send a token to. Text that is not an address is refused too. */
export function isBlockedAddress(address: string): boolean {
  const v4 = v4Bytes(address);
  if (v4 !== undefined) return blockedV4(v4);
  const v6 = v6Bytes(address);
  if (v6 === undefined) return true;
  const zeros = (from: number, to: number): boolean => v6.slice(from, to).every(byte => byte === 0);
  const [b0 = 0, b1 = 0, b2 = 0, b3 = 0] = v6;
  // IPv4 translated (::ffff:0:a.b.c.d, ::ffff:0:0/96) and ISATAP (any prefix, then 0000:5efe or 0200:5efe, then IPv4).
  if (zeros(0, 8) && v6[8] === 0xff && v6[9] === 0xff && v6[10] === 0 && v6[11] === 0) return blockedV4(v6.slice(12));
  if ((v6[8] === 0x00 || v6[8] === 0x02) && v6[9] === 0x00 && v6[10] === 0x5e && v6[11] === 0xfe && blockedV4(v6.slice(12))) return true;
  // IPv4 inside IPv6: mapped (::ffff:a.b.c.d), compatible (::a.b.c.d, which takes in :: and ::1), translated (64:ff9b::/96).
  if (zeros(0, 10) && v6[10] === 0xff && v6[11] === 0xff) return blockedV4(v6.slice(12));
  if (zeros(0, 12)) return true;
  if (b0 === 0x00 && b1 === 0x64 && b2 === 0xff && b3 === 0x9b) return zeros(4, 12) ? blockedV4(v6.slice(12)) : true;
  // 6to4 (2002::/16) carries an IPv4 address in its next four bytes; Teredo (2001::/32) hides one. Both refused when unsure.
  if (b0 === 0x20 && b1 === 0x02) return blockedV4(v6.slice(2, 6));
  if (b0 === 0x20 && b1 === 0x01 && b2 === 0 && b3 === 0) return true;
  if (b0 === 0x20 && b1 === 0x01 && b2 === 0x0d && b3 === 0xb8) return true; // documentation
  if (b0 === 0x01 && b1 === 0x00 && zeros(2, 8)) return true; // discard
  if ((b0 & 0xfe) === 0xfc) return true; // unique local, which takes in fd00:ec2::254, a cloud metadata address
  if (b0 === 0xfe && (b1 & 0xc0) === 0x80) return true; // link-local
  if (b0 === 0xfe && (b1 & 0xc0) === 0xc0) return true; // site-local, old
  if (b0 === 0xff) return true; // multicast
  return false;
}

export type Resolve = (host: string) => Promise<readonly LookupAddress[]>;
export type Connect = (url: URL, address: LookupAddress, init: RequestInit) => Promise<Response>;

/** Every address a host resolves to. An address written as the host is itself. */
export const resolveHost: Resolve = async host => {
  const bare = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  if (v4Bytes(bare) !== undefined) return [{ address: bare, family: 4 }];
  if (v6Bytes(bare) !== undefined) return [{ address: bare, family: 6 }];
  return lookup(bare, { all: true, verbatim: true });
};

/** Why a host may not be sent a token, or `undefined` when every address it resolves to is public. */
export async function refusedHost(host: string, resolve: Resolve = resolveHost): Promise<{ reason: string } | { address: LookupAddress }> {
  let addresses: readonly LookupAddress[];
  try {
    addresses = await resolve(host);
  } catch {
    return { reason: 'its name does not resolve' };
  }
  if (addresses.length === 0) return { reason: 'its name does not resolve' };
  // Every address is checked, not only the first: a name with one public and one private address is refused.
  if (addresses.some(one => isBlockedAddress(one.address))) return { reason: 'it is, or resolves to, a private, loopback, link-local or metadata address' };
  return { address: addresses[0] as LookupAddress };
}

const MOST_ANSWER = 1024 * 1024;

/**
 * The headers a pinned request sends: only those a call may send (IR655), and `Host` always the API's own, so nothing a
 * definition or a caller gives can point the request at another app on the same address.
 */
export function pinnedHeaders(url: URL, init: RequestInit): Record<string, string> {
  const headers: Record<string, string> = {};
  new Headers(init.headers).forEach((value, name) => {
    if (isAllowedHeader(name)) headers[name] = value;
  });
  return { host: url.host, ...headers };
}

/** Makes one HTTPS request to the address already checked, keeping the host's name for TLS. Follows no redirect. */
export const connectPinned: Connect = (url, address, init) =>
  new Promise((resolve, reject) => {
    const headers = pinnedHeaders(url, init);
    if (typeof init.body === 'string') headers['content-length'] = String(Buffer.byteLength(init.body));
    const request = httpsRequest(
      url,
      {
        method: init.method ?? 'GET',
        headers,
        servername: url.hostname.replace(/^\[|\]$/g, ''),
        // Whatever the name answers now, the connection goes to the address that was checked.
        lookup: (_host: string, options: { all?: boolean }, done: (error: Error | null, address: string | LookupAddress[], family?: number) => void) =>
          options.all === true ? done(null, [address]) : done(null, address.address, address.family),
      } as never,
      response => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > MOST_ANSWER) request.destroy(new Error('The answer is too large.'));
          else chunks.push(chunk);
        });
        response.on('error', reject);
        response.on('end', () => {
          const status = response.statusCode ?? 502;
          const pairs: [string, string][] = [];
          for (const [name, value] of Object.entries(response.headers)) for (const one of Array.isArray(value) ? value : value === undefined ? [] : [value]) pairs.push([name, one]);
          resolve(new Response(status === 204 || status === 304 ? null : Buffer.concat(chunks), { status: status < 200 || status > 599 ? 502 : status, headers: pairs }));
        });
      },
    );
    init.signal?.addEventListener('abort', () => request.destroy(new Error('The call took too long.')));
    request.on('error', reject);
    request.end(typeof init.body === 'string' ? init.body : undefined);
  });

/**
 * A fetch for the registry's gateway: `https` only, the host resolved and checked on every request, and the connection
 * pinned to the checked address.
 */
export function pinnedFetch(resolve: Resolve = resolveHost, connect: Connect = connectPinned): (input: string, init: RequestInit) => Promise<Response> {
  return async (input, init) => {
    const url = new URL(input);
    if (url.protocol !== 'https:') throw new Error('Only an https address is called.');
    // Resolving the name counts against the call's wait too: a slow resolver cannot hold the request past it.
    const stopped = new Promise<never>((_resolve, reject) => {
      if (init.signal?.aborted === true) reject(new Error('The call took too long.'));
      init.signal?.addEventListener('abort', () => reject(new Error('The call took too long.')), { once: true });
    });
    const checked = await Promise.race([refusedHost(url.hostname, resolve), stopped]);
    if ('reason' in checked) throw new Error(`The API's address is refused: ${checked.reason}.`);
    return connect(url, checked.address, init);
  };
}
