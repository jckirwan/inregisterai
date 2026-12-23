/**
 * An address as it is written in a site's source, turned into a path the contract can hold, or the reason it cannot be.
 * Only what is certain gets through: every character is checked, a value in the path becomes a named blank, and nothing
 * that looks like a password or a key is ever handed back. No reason repeats what the source says.
 */

export interface Address {
  /** Starts with `/`, with each value as a `{name}` blank. */
  readonly path: string;
  /** `https://host`, when the address names one. Never with a name or a password. */
  readonly origin?: string;
  /** The blanks, in order. */
  readonly blanks: readonly string[];
  /** The names asked with in the query. Never their values. */
  readonly query: readonly string[];
}

export type AddressRead = Address | { readonly reason: string };

export const UNREADABLE_VALUE = 'its address holds a value the draft cannot name';

const NAME = /^(?:(?:encodeURIComponent|String)\(\s*)?(?:[A-Za-z_$][\w$]*(?:\?\.|\.))*([A-Za-z_$][\w$]*)\s*\)?$/;
const PATH = /^\/(?:[A-Za-z0-9_\-.~:@/]|\{[A-Za-z_$][\w$]*\})*$/;
/**
 * Whether one part of a path is a key, as a webhook or a bot carries it: a long mix of letters and numbers that is not
 * a slug, whose hyphenated pieces are all words or short numbers. A value filled in by the code is not counted.
 * A part cut short has an end that cannot be seen, so a shorter one counts and nothing is taken for a slug.
 */
function isKey(part: string, cut = false): boolean {
  const written = part.replace(/\$\{[^}]*\}?|\{[^}]*\}/g, '');
  if (written.length < (cut ? 8 : 20) || !/[A-Za-z]/.test(written) || !/\d/.test(written)) return false;
  return cut || !written.split('-').every(piece => /^(?:[A-Za-z]*|\d{1,4})$/.test(piece));
}

const LOOKS_LIKE_A_KEY = 'part of its address looks like a key, which belongs in no file: keep it on the server';

/** `content` is what stands between the quotes; `template` says they were backticks, so `${...}` is a value. */
export function readAddress(content: string, template: boolean): AddressRead {
  // A value in front of the first `/` is where the backend is, which the client is given.
  let text = template ? content.replace(/^(?:\$\{[^{}]*\})+(?=\/)/, '') : content;
  if (template && text.startsWith('${')) return { reason: 'its address starts with a value the draft cannot read' };
  let origin: string | undefined;
  const absolute = /^(https?):\/\/([^/?#]*)(.*)$/s.exec(text);
  if (absolute !== null) {
    const host = absolute[2] ?? '';
    if (host.includes('@')) return { reason: 'its address carries a name and a password, which belong in no file: take them out of the code and change them' };
    if (!/^[A-Za-z0-9.-]+(?::\d+)?$/.test(host)) return { reason: 'its host is not written in the address' };
    origin = `${absolute[1]}://${host}`;
    text = absolute[3] === '' ? '/' : (absolute[3] ?? '/');
  }
  if (!text.startsWith('/')) return { reason: 'its address does not start with `/`, so the draft cannot tell what it is added to' };
  if (/[?&]rest_route=/.test(text)) return { reason: 'it asks with `rest_route` in the query, so its path is in the query: write the `/wp-json` path instead' };

  let unnamed = false;
  const named = template
    ? text.replace(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_all, expression: string) => {
        const name = NAME.exec(expression.trim())?.[1];
        if (name === undefined) unnamed = true;
        return `{${name ?? '-'}}`;
      })
    : text;
  const [before = '', ...rest] = named.split('?');
  // A `?` inside a value the draft could not name would cut the path short, so the whole address is refused.
  if (unnamed && (before.includes('{-}') || before.includes('${'))) return { reason: UNREADABLE_VALUE };
  const path = (before.split('#')[0] ?? '').replace(/(?<=.)\/$/, '');
  if (!PATH.test(path)) return { reason: UNREADABLE_VALUE };
  const blanks = [...path.matchAll(/\{([^}]*)\}/g)].map(match => match[1] ?? '');
  if (new Set(blanks).size !== blanks.length) return { reason: 'two values in its address have the same name' };
  // `...` is what a key was replaced with when the sentence was written.
  if (path.split('/').some(part => part === '...' || isKey(part))) return { reason: LOOKS_LIKE_A_KEY };
  const query = [...new Set(rest.join('?').split('&').map(pair => pair.split('=')[0] ?? '').filter(name => /^[A-Za-z_][\w-]{0,40}$/.test(name)))];
  return { path, ...(origin === undefined ? {} : { origin }), blanks, query };
}

/** The path of one address found in a sentence, with each key in it replaced by `...`. The full stops after it are kept. */
function redactPath(address: string): string {
  const [, origin = '', path = '', rest = ''] = /^((?:[a-z][a-z\d+.-]*:)?\/\/[^/?#]*)?((?:\$\{[^}]*\}|[^?#])*)(.*)$/is.exec(address) ?? [];
  const stops = rest === '' ? (/\.*$/.exec(path)?.[0] ?? '') : '';
  const parts = path.slice(0, path.length - stops.length).split('/');
  // Three dots say the address was cut short, so its last part may be the start of a key.
  const clean = parts.map((part, i) => (isKey(part, stops.length >= 3 && i === parts.length - 1) ? '...' : part)).join('/');
  return `${origin}${clean}${stops}${rest}`;
}

/** A name, a password or a key in any address inside a sentence, taken out. */
export function redact(text: string): string {
  return text
    .replace(/(\/\/)[^/\s"'`?#]*@/g, '$1')
    .replace(/(?<=^|[\s"'`(])(?:(?:[a-z][a-z\d+.-]*:)?\/\/|\/)[^\s"'`]*/gi, redactPath)
    .replace(/([?&][^=&\s"'`]*(?:key|token|secret|password|passwd|pwd|auth|sig|session|code)[^=&\s"'`]*=)[^&\s"'`]*[^&\s"'`.]/gi, '$1...');
}
