import { addressFields, isBind, isPage, sliceOfPath } from '@inregister/definition';
import type { Definition, PageCard, Schema, StateSlice } from '@inregister/definition';
import { error, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestNames } from './suggest.ts';
import { allCards } from './walk.ts';

/**
 * Fields of a slice kept in the page's address (record 0073).
 *
 * IR658 a field or its name cannot be written in an address
 * IR659 two fields of one page have the same name in the address
 * IR660 a page lists in `address` something that is not a slice with `address`
 * IR661 what may never be in an address: a visitor's value, a secret, or a value from a call's answer
 * IR662 `address` together with `shareAcrossTabs`
 * IR663 (warning) a slice has `address` and no page lists it
 */

const PLAIN = /^[A-Za-z0-9._~-]+$/;
const SECRET = /(password|passwd|passcode|passphrase)s?$|^(pwd|secret|token|otp|totp|apikey|onetimecode|credential)s?$/;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Does a name read as a password, token, secret or one-time code? Its words are read apart and in twos and threes, so `apiKey` and `one-time-code` count. */
function readsAsSecret(name: string): boolean {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(word => word !== '');
  return words.some((_, at) => [1, 2, 3].some(length => at + length <= words.length && SECRET.test(words.slice(at, at + length).join(''))));
}

/** Can a value of this shape be written as words and read back? */
function writable(shape: Schema): boolean {
  if (shape.enum !== undefined) return true;
  if (shape.type === 'string' || shape.type === 'number' || shape.type === 'integer' || shape.type === 'boolean') return true;
  return shape.type === 'array' && (shape.items?.type === 'string' || shape.items?.enum !== undefined);
}

export function checkAddress(definition: Definition, out: Problem[]): void {
  const slices = definition.contract.state;
  const fileOf = (name: string): string => Object.values(definition.owners).find(owner => name in owner.slices)?.file ?? 'contract/state.json';
  const addressed = Object.keys(slices).filter(name => slices[name]?.address !== undefined);

  for (const name of addressed) checkSlice(name, slices[name] as StateSlice, `${fileOf(name)}: ${name}`, out);
  checkSetters(definition, out);

  const listed = new Set<string>();
  for (const card of allCards(definition)) {
    if (!isPage(card) || card.address === undefined) continue;
    checkPage(definition, card, listed, out);
  }
  for (const name of addressed) {
    if (!listed.has(name)) out.push(warning('IR663', `The shared state "${name}" names fields for the address, but no page lists it, so nothing is written.`, `${fileOf(name)}: ${name}.address`, `Add "address": ["${name}"] to the page whose address should hold them, or take "address" out of the slice.`));
  }
}

function checkSlice(name: string, slice: StateSlice, where: string, out: Problem[]): void {
  const address: unknown = slice.address;
  const at = `${where}.address`;
  const unwritable = (message: string, place: string, fix: string): void => void out.push(error('IR658', message, place, fix));
  if (slice.visitor === true) out.push(error('IR661', `The shared state "${name}" is the visitor's own, and an address is kept in history, logs and links people send.`, at, 'Take "address" out. A visitor\'s value never goes in an address.'));
  if (slice.shareAcrossTabs === true) out.push(error('IR662', `The shared state "${name}" is both in the address and shared across tabs, so one tab would rewrite another's link.`, at, 'Take out "shareAcrossTabs", or "address".'));
  if (!isObject(address)) return unwritable(`"address" of "${name}" is not an object of field names.`, at, 'Write "address": { "<field>": "<name in the address>" }.');
  if (!isObject(slice.initial) || (slice.shape.properties === undefined && slice.shape.values === undefined)) {
    return unwritable(`The shared state "${name}" has no fields, so nothing of it can be named in the address.`, at, 'Give the slice a shape with named fields, and a starting value for each.');
  }
  const claimed = new Map<string, string>();
  for (const [field, written] of Object.entries(address)) {
    const place = `${at}.${field}`;
    const shape = slice.shape.properties?.[field] ?? slice.shape.values;
    if (shape === undefined) {
      const close = closestNames(field, Object.keys(slice.shape.properties ?? {}));
      unwritable(`"${name}" has no field "${field}" to keep in the address.`, place, close.length > 0 ? `Name a field of the slice. The closest are ${quoteList(close)}.` : 'Add the field to the slice, or take it out of "address".');
      continue;
    }
    if (!writable(shape)) {
      unwritable(`The field "${field}" of "${name}" cannot be written in an address.`, place, 'An address holds words, a number, yes or no, one of a fixed set, or a list of words or of a fixed set. Keep other values out of "address".');
      continue;
    }
    const long = isObject(written) ? written : { name: written };
    const extra = Object.keys(long).filter(key => !['name', 'yes', 'no'].includes(key));
    const words = [long['name'], ...('yes' in long ? [long['yes']] : []), ...('no' in long ? [long['no']] : [])];
    const [field_] = addressFields({ [field]: written });
    if (extra.length > 0 || words.some(word => typeof word !== 'string' || !PLAIN.test(word)) || field_ === undefined) {
      unwritable(`The name of "${field}" in the address is not a plain name.`, place, 'Write "<name>", or { "name": "<name>", "yes": "1", "no": "0" }, with letters, digits, ".", "_", "~" and "-".');
      continue;
    }
    if (('yes' in long || 'no' in long) && (shape.type !== 'boolean' || shape.enum !== undefined)) {
      unwritable(`"${field}" is given words for yes and no, but it is not yes or no.`, place, 'Give "yes" and "no" only to a boolean field.');
      continue;
    }
    if (shape.type === 'boolean' && field_.yes === field_.no) {
      unwritable(`"${field}" writes yes and no as the same word, "${field_.yes}".`, place, 'Give "yes" and "no" different words.');
      continue;
    }
    if (readsAsSecret(field) || readsAsSecret(field_.name)) out.push(error('IR661', `The field "${field}" of "${name}" reads as a password, token, secret or one-time code, and an address is kept in history, logs and links people send.`, place, 'Take it out of "address". A secret never goes in an address.'));
    const other = claimed.get(field_.name);
    if (other !== undefined) out.push(error('IR659', `"${other}" and "${field}" of "${name}" are both named "${field_.name}" in the address.`, place, 'Give each field its own name.'));
    claimed.set(field_.name, field);
  }
}

/** What an action puts in a field that is kept in the address. */
function checkSetters(definition: Definition, out: Problem[]): void {
  const slices = definition.contract.state;
  for (const [name, action] of Object.entries(definition.contract.actions)) {
    for (const [path, value] of Object.entries(action.sets ?? {})) {
      const found = sliceOfPath(slices, path);
      const fields = found === undefined ? [] : addressFields(slices[found.slice]?.address);
      if (found === undefined || !fields.some(field => found.rest.length === 0 || field.field === found.rest[0])) continue;
      if (!isBind(value)) continue;
      const [from, ...rest] = value.$bind.split('.');
      if (from !== 'result' && !(from === 'args' && readsAsSecret(rest.join('.')))) continue;
      const file = Object.values(definition.owners).find(owner => name in owner.actions)?.file ?? 'contract/actions.json';
      out.push(
        error(
          'IR661',
          from === 'result' ? `The action "${name}" sets "${path}", which is kept in the address, from what its call answered.` : `The action "${name}" sets "${path}", which is kept in the address, from "${value.$bind}", which reads as a secret.`,
          `${file}: ${name}.sets.${path}`,
          'An address holds only what the person chose. Keep this value in a field that is not in "address".',
        ),
      );
    }
  }
}

/** One page's address: every name it lists is a slice with `address`, and no two fields there have one name. */
function checkPage(definition: Definition, page: PageCard, listed: Set<string>, out: Problem[]): void {
  const where = `${page.file}: address`;
  const slices = definition.contract.state;
  const list: unknown = page.address;
  if (!Array.isArray(list)) {
    out.push(error('IR660', `"address" of "${page.name}" is not a list of slice names.`, where, 'Write "address": ["<slice>"].'));
    return;
  }
  const claimed = new Map<string, string>();
  for (const name of list as unknown[]) {
    const slice = typeof name === 'string' && Object.hasOwn(slices, name) ? slices[name] : undefined;
    if (typeof name !== 'string' || slice?.address === undefined) {
      const close = closestNames(String(name), Object.keys(slices).filter(known => slices[known]?.address !== undefined));
      out.push(error('IR660', `"${page.name}" keeps "${String(name)}" in its address, but that is not a slice with "address".`, where, close.length > 0 ? `Name a slice that has "address". The closest are ${quoteList(close)}.` : `Give the slice an "address", as { "<field>": "<name>" }, or take "${String(name)}" out of the page.`));
      continue;
    }
    listed.add(name);
    for (const field of addressFields(slice.address)) {
      const other = claimed.get(field.name);
      // Two fields of one slice with one name are said once, at the slice.
      if (other !== undefined && other !== name) out.push(error('IR659', `On "${page.name}", "${other}" and "${name}" both use the name "${field.name}" in the address.`, where, `Rename it in one of the two slices, or keep only one of them in this page's address.`));
      claimed.set(field.name, name);
    }
  }
}
