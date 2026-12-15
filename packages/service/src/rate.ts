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

/** The caller an address stands for: IPv4 as it is, IPv6 as its /64. One rule, kept with the site gateway's limit. */
export { addressGroup } from '@inregister/gateway';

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
