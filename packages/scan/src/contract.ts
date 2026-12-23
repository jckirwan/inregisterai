/**
 * The API layer: the files where a codebase defines its backend calls.
 * Those files are never reported for calls written by hand, and the endpoints they define are read,
 * so a call written by hand elsewhere can be told which hook makes the same call.
 */
import { globToRegExp } from './glob.ts';
import type { KnownCall } from './types.ts';

/** Says whether a file is part of the API layer: it holds one of the marker calls, such as `.injectEndpoints(`. */
export function isApiLayer(source: string, markers: readonly string[]): boolean {
  return markers.some(marker => source.includes(marker));
}

/** `name: builder.query(` or `name: build.mutation<...>(`: the builder may have any name. */
const ENDPOINT = /\b([A-Za-z_$][\w$]*)\s*:\s*[A-Za-z_$][\w$]*\s*\.\s*(query|mutation)\s*[<(]/g;

/** Turns `/plans/${id}?x=1` into `/plans/*`: an expression becomes one wildcard segment and the query is dropped. */
function normalisePath(raw: string): string {
  const path = (raw.replace(/\$\{[^}]*\}/g, '*').split(/[?#]/)[0] ?? '').replace(/\/$/, '');
  return path.startsWith('/') || /^https?:/.test(path) ? path : `/${path}`;
}

function capitalise(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** The RTK Query endpoints a file defines, with the method, the path and the hook RTK names after each one. */
export function readRtkEndpoints(source: string): KnownCall[] {
  const starts: { name: string; kind: string; index: number }[] = [];
  ENDPOINT.lastIndex = 0;
  for (let match = ENDPOINT.exec(source); match !== null; match = ENDPOINT.exec(source)) {
    starts.push({ name: match[1] ?? '', kind: match[2] ?? 'query', index: match.index });
  }
  const calls: KnownCall[] = [];
  starts.forEach((start, position) => {
    const body = source.slice(start.index, starts[position + 1]?.index ?? source.length);
    const url = /\burl\s*:\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1/.exec(body);
    const returned = /\bquery\s*:\s*(?:\([^)]*\)|[\w$]+)\s*=>\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1/.exec(body);
    const firstPath = /(['"`])(\/(?:(?!\1)[^\\\s])*)\1/.exec(body);
    const raw = url?.[2] ?? returned?.[2] ?? firstPath?.[2];
    if (raw === undefined) return;
    const method = /\bmethod\s*:\s*['"`](\w+)['"`]/.exec(body)?.[1]?.toUpperCase() ?? (start.kind === 'mutation' ? 'POST' : 'GET');
    calls.push({ name: start.name, method, path: normalisePath(raw), hook: `use${capitalise(start.name)}${start.kind === 'mutation' ? 'Mutation' : 'Query'}` });
  });
  return calls;
}

/**
 * Whether one part of a path is a key, as a webhook or a bot carries it: a long mix of letters and numbers that is not
 * a slug, whose hyphenated pieces are all words or short numbers. A value filled in by the code is not counted.
 */
function isKey(part: string): boolean {
  const written = part.replace(/\$\{[^}]*\}?|\{[^}]*\}/g, '');
  if (written.length < 20 || !/[A-Za-z]/.test(written) || !/\d/.test(written)) return false;
  return !written.split('-').every(piece => /^(?:[A-Za-z]*|\d{1,4})$/.test(piece));
}

/** An address with nothing secret in it: no name and password before the host, no key in its path, and no value of a query field named like a key. */
export function redactAddress(address: string): string {
  const [, origin = '', path = '', rest = ''] = /^((?:[a-z][a-z\d+.-]*:)?\/\/[^/?#]*)?((?:\$\{[^}]*\}|[^?#])*)(.*)$/is.exec(address) ?? [];
  const clean = path.split('/').map(part => (isKey(part) ? '...' : part)).join('/');
  return `${origin}${clean}${rest}`
    .replace(/^([a-z][a-z\d+.-]*:)?\/\/[^/?#]*@/i, '$1//')
    .replace(/([?&#][^=&#]*(?:key|token|secret|password|passwd|pwd|auth|sig|session|code)[^=&#]*=)[^&#]*/gi, '$1...');
}

/** Says whether an address is one the settings allow, such as a third-party or dev-server address. */
export function isAllowedCall(address: string | null, patterns: readonly string[]): boolean {
  return address !== null && patterns.some(pattern => globToRegExp(pattern).test(address));
}

/** The known call that a hand-written one makes. A `*` segment in a known path matches any one segment. */
export function matchCall(calls: readonly KnownCall[], method: string, address: string | null): KnownCall | undefined {
  if (address === null) return undefined;
  const path = (address.split(/[?#]/)[0] ?? '').replace(/\/$/, '');
  return calls.find(call => {
    if (call.method.toUpperCase() !== method) return false;
    if (!call.path.includes('*')) return path === call.path || path.endsWith(call.path);
    const pattern = call.path
      .split('*')
      .map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('[^/]+');
    return new RegExp(`${pattern}$`).test(path);
  });
}
