/**
 * Two small helpers shared by every route that limits how often a caller may ask.
 */
import type { IncomingMessage } from 'node:http';

/**
 * Who is asking. Behind the host's proxy, the address is the LAST entry of X-Forwarded-For: that is the one the proxy
 * added itself. The entries before it were written by the caller, who may put anything there.
 */
export function clientAddress(request: IncomingMessage, behindProxy: boolean): string {
  if (behindProxy) {
    const header = request.headers['x-forwarded-for'];
    const entries = (Array.isArray(header) ? header.join(',') : (header ?? '')).split(',').map(entry => entry.trim()).filter(entry => entry !== '');
    const last = entries.at(-1);
    if (last !== undefined) return last;
  }
  return request.socket.remoteAddress || 'unknown';
}

/**
 * The part of an address that one client holds. An IPv4 address is its own. An IPv6 address is the first four groups
 * (its /64), because one client usually holds a whole /64 and can pick any address in it.
 */
export function addressGroup(address: string): string {
  const plain = address.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(plain);
  if (mapped?.[1] !== undefined) return mapped[1];
  if (!plain.includes(':')) return plain;
  const [head = '', tail] = plain.split('::');
  const first = head === '' ? [] : head.split(':');
  const last = tail === undefined || tail === '' ? [] : tail.split(':');
  const groups = tail === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last];
  if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return plain;
  return `${groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** Counts asks per caller in a sliding window. Holds at most `maxKeys` callers: the oldest are let go first. */
export class RateWindow {
  readonly #tries = new Map<string, number[]>();

  constructor(
    readonly limit: number,
    readonly windowMs: number,
    readonly maxKeys = 10_000,
  ) {}

  /** Is this caller over its share? Counts this ask when it is not. */
  over(who: string, at = Date.now()): boolean {
    const recent = (this.#tries.get(who) ?? []).filter(time => time > at - this.windowMs);
    const over = recent.length >= this.limit;
    // Set again, so the caller moves to the end of the map and the oldest are at the front.
    this.#tries.delete(who);
    this.#tries.set(who, over ? recent : [...recent, at]);
    while (this.#tries.size > this.maxKeys) {
      const oldest = this.#tries.keys().next().value;
      if (oldest === undefined) break;
      this.#tries.delete(oldest);
    }
    return over;
  }

  get size(): number {
    return this.#tries.size;
  }
}
