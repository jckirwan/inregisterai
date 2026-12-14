/**
 * Ids for the parts a composition names with `handle` (0053, answer 3). No one types an id.
 *
 * - **By construction:** a part's address is the registry, the composition's registered name, the composition's place in the
 *   page tree and the handle, plus its place in each list that repeats it. No two parts on a page have the same address.
 * - **At run time:** the id is a short hash of that address, so a server and a browser make the same id with no counter, in
 *   whatever order they draw. `claimId` checks the id is free before it is used: a taken id stops the drawing in development
 *   and in CI, and is said once in production, as a second stylesheet is (0051).
 *
 * This module draws nothing and reads no page, so the drawer, a server and the live runtime can all call it.
 */
import { runtimeMode } from './mode.ts';
import type { RuntimeMode } from './mode.ts';

/** Where a named part sits. Two parts with the same address are the same part. */
export interface PartAddress {
  /** The registry or project the composition is registered in: the definition's name. */
  readonly registry: string;
  /** The composition's registered name, or the page's for a part the page names itself. */
  readonly composition: string;
  /** The composition's place in the page tree, such as `0.main.1>select-field`. A page's own parts have `''`. */
  readonly place: string;
  /** The handle, such as `title`. */
  readonly handle: string;
  /**
   * The part's place in each `each` that repeats it, outermost first: the item's key where the list gives one (IR144), so an
   * item keeps its ids when the list reorders, and its index where it does not. Left out for a part no list repeats.
   */
  readonly repeat?: readonly (number | string)[];
}

/** The address as one string, with nothing that could let two parts run into each other. */
export function addressText(address: PartAddress): string {
  return JSON.stringify([address.registry, address.composition, address.place, address.handle, address.repeat ?? []]);
}

/** Mixes the bits of a 32-bit number so that a small change in what went in changes about half of what comes out. */
function settle(value: number): number {
  let mixed = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

/** Two 32-bit hashes of the same text, made two ways, so that together they hold 48 bits worth of the address. */
function hashText(text: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    first = Math.imul(first ^ unit, 0x01000193);
    second = Math.imul(second ^ unit, 0x5bd1e995) ^ (second >>> 15);
  }
  const high = settle(first);
  const low = settle(second ^ high) & 0xffff;
  return `${high.toString(36).padStart(7, '0')}${low.toString(36).padStart(4, '0')}`;
}

/**
 * The id of a named part: `ir-<handle>-<hash of its address>`, such as `ir-size-0k2x9b71f3q`. The same address always gives
 * the same id, on a server and in a browser. The handle is in it only so a person reading the page can tell what it names.
 */
export function handleId(address: PartAddress): string {
  return `ir-${address.handle}-${hashText(addressText(address))}`;
}

/** Ids already said in production, so each is said once. */
const told = new Set<string>();

/**
 * Checks an id is free before it is used, and gives it back. `taken` says whether something else on the page already has
 * it. A taken id throws in development and in CI, so the build or the test run fails; in production it is said once in the
 * console and the page keeps drawing. The mode follows the bundler's `process.env.NODE_ENV`, as the stylesheet's does.
 */
export function claimId(id: string, taken: (id: string) => boolean, mode?: RuntimeMode): string {
  if (!taken(id)) return id;
  const message = `InRegisterAi: the id "${id}" is already on the page, so two parts would answer to it. An id made from a handle is unique to its part's address; another copy of the same page or part, or an id typed into the page by hand, is drawn here too. Draw each part once, and let handles make every id (0053).`;
  if (runtimeMode(mode) === 'development') throw new Error(message);
  if (!told.has(id)) {
    told.add(id);
    console.warn(message);
  }
  return id;
}
