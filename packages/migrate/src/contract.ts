import { readAddress } from './address.ts';
import { rtkEndpoints } from './api.ts';
import type { ReadCall } from './api.ts';
import { screenOf } from './draft.ts';
import type { FindingRow, FindingsFile } from './findings.ts';

/** One backend call, as the draft contract writes it. */
export interface CallDraft {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  /** What fills each blank in the path. */
  readonly takes?: Readonly<Record<string, string>>;
  /** Where it came from: an RTK Query endpoint, another library's call, or a call written by hand. */
  readonly from: ReadCall['from'] | 'hand-written';
  readonly hook?: string;
}

const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The RTK Query endpoints a source file defines: name, method and path. Each value in a path is a `{name}` blank. */
export function readRtkEndpoints(source: string): Omit<CallDraft, 'from'>[] {
  return rtkEndpoints(source).flatMap(({ name, kind, read }) =>
    'reason' in read ? [] : [{ name, method: read.method, path: `${read.address.origin ?? ''}${read.address.path}`, hook: `use${capitalise(name)}${kind === 'mutation' ? 'Mutation' : 'Query'}` }],
  );
}

const HAND = /^A backend call written by hand with \w+: ([A-Z]+) (\S+?)\.$/;

/** A contract name from an address: `/api/v2/team/invitations` and POST give `team.invitations`. */
export function callName(method: string, path: string): string {
  const parts = path
    .split('/')
    .filter(p => p !== '' && !p.includes('{') && p !== 'api' && !/^v\d+$/.test(p) && !p.startsWith('http'))
    .map(p => p.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  const base = parts.slice(0, 2).join('.') || 'call';
  return parts.length > 1 ? base : `${base}.${method.toLowerCase()}`;
}

/** A hand-written call as the draft can write it, or the reason it cannot be written. */
export type HandCall = { readonly method: string; readonly path: string; readonly takes?: Readonly<Record<string, string>> } | { readonly reason: string };

const JOINED = 'its address is joined to a value with `+`, so the draft cannot name the value';

function handCall(method: string, written: string, template: boolean): HandCall {
  const address = readAddress(written, template);
  if ('reason' in address) return address;
  if (address.path.endsWith('/graphql')) return { reason: 'it goes to a GraphQL address, so it moves by its operations' };
  const takes = Object.fromEntries(address.blanks.map(name => [name, 'string']));
  return { method: method.toUpperCase(), path: `${address.origin ?? ''}${address.path}`, ...(address.blanks.length === 0 ? {} : { takes }) };
}

/** The first argument of the call at a finding's line: a quoted address, or what the call takes in its place. */
function addressAt(lines: readonly string[], line: number): HandCall {
  const window = lines.slice(line - 1, line + 8).join('\n');
  const first = /\b(?:fetch|axios|XMLHttpRequest|\$\.ajax)\b/.exec(window);
  // Keep to this call: stop where the next one starts.
  const next = first === null ? null : /\b(?:fetch|axios|XMLHttpRequest|\$\.ajax)\b/.exec(window.slice(first.index + first[0].length));
  const text = first === null || next === null ? window : window.slice(0, first.index + first[0].length + next.index);
  const open = /\b(?:fetch|get|post|put|patch|delete|head|request|open|ajax)\s*\(\s*/i.exec(text);
  const after = open === null ? text : text.slice(open.index + open[0].length);
  const quoted = /^(['"`])((?:(?!\1)[^\\]|\\.)*)\1(\s*\+)?/.exec(after.replace(/^(?:['"`](?:GET|POST|PUT|PATCH|DELETE|HEAD)['"`]\s*,\s*)/i, ''));
  if (quoted === null) return { reason: 'its address is not written in the call: it is a name that holds the address, so the draft cannot read it' };
  if (quoted[3] !== undefined) return { reason: JOINED };
  const method =
    /\bmethod\s*:\s*['"`](\w+)['"`]/i.exec(text)?.[1] ??
    /\.\s*(get|post|put|patch|delete|head)\s*\(/i.exec(text)?.[1] ??
    /\.open\(\s*['"`](\w+)['"`]/i.exec(text)?.[1] ??
    'GET';
  return handCall(method, quoted[2] ?? '', quoted[1] === '`');
}

/** What a hand-written call finding says it is, read from its sentence, or from its line in the source when the sentence does not hold the whole address. */
export function readHandCall(finding: FindingRow, read: (file: string) => readonly string[] | undefined = () => undefined): HandCall {
  const m = HAND.exec(finding.what);
  const written = m?.[2] ?? '';
  // Dots at the end of a path say it was cut short. After a `?` they stand for a value, and the path is whole.
  const cut = written.endsWith('...') && !written.includes('?');
  const said = m === null || cut ? undefined : handCall(m[1] ?? 'GET', written, true);
  // An address ending in `/` may be joined to a value, which only the source shows.
  if (said !== undefined && !('reason' in said) && !written.endsWith('/')) return said;
  const lines = read(finding.file);
  if (lines === undefined) return said ?? { reason: 'its address is not in the finding and the source file could not be read' };
  const again = addressAt(lines, finding.line);
  if (said === undefined || 'reason' in said) return again;
  return 'reason' in again && again.reason === JOINED ? again : said;
}

/** The hand-written calls the draft could not write, each with why. */
export function callsLeftOut(findings: FindingsFile, read: (file: string) => readonly string[] | undefined = () => undefined): { finding: FindingRow; reason: string }[] {
  const out: { finding: FindingRow; reason: string }[] = [];
  for (const finding of findings.findings) {
    if (finding.kind !== 'hand-written-call') continue;
    const call = readHandCall(finding, read);
    if ('reason' in call) out.push({ finding, reason: call.reason });
  }
  return out;
}

/** Two calls are the same when only the names of their blanks differ. */
const sameAs = (method: string, path: string): string => `${method} ${path.replace(/\{[^}]*\}/g, '{}')}`;

/**
 * The draft contract: every call read from the site's own API layer, then every different call a finding says was written by hand.
 * A hand-written call whose address the scan did not keep is read again from its line with `read`.
 */
export function draftCalls(fromSource: readonly ReadCall[], findings: FindingsFile, read: (file: string) => readonly string[] | undefined = () => undefined): CallDraft[] {
  const seen = new Set<string>();
  const names = new Set<string>();
  const out: CallDraft[] = [];
  const add = (call: Omit<CallDraft, 'name'> & { name?: string }): void => {
    const id = sameAs(call.method, call.path);
    if (seen.has(id)) return;
    seen.add(id);
    let name = call.name ?? callName(call.method, call.path);
    for (let n = 2; names.has(name); n++) name = `${call.name ?? callName(call.method, call.path)}-${n}`;
    names.add(name);
    out.push({ ...call, name });
  };
  for (const call of fromSource) add(call);
  for (const f of findings.findings) {
    if (f.kind !== 'hand-written-call') continue;
    const call = readHandCall(f, read);
    if ('reason' in call) continue;
    const named = callName(call.method, call.path) === `call.${call.method.toLowerCase()}`;
    add({ ...call, from: 'hand-written', ...(named ? { name: `${screenOf(f.file)}.${call.method.toLowerCase()}` } : {}) });
  }
  return out;
}

/** The contract file's content. */
export function callsJson(calls: readonly CallDraft[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const c of calls) {
    out[c.name] = {
      purpose: `TODO: say what ${c.method} ${c.path} is for.`,
      backend: { method: c.method, path: c.path },
      // Every call says what it returns (IR674). `{}` says it is not known yet.
      returns: {},
      ...(c.takes === undefined ? {} : { takes: c.takes }),
    };
  }
  return out;
}

/**
 * `contract/backend.json` from the calls read in the site: the check needs each method and path to be there (IR601). Only
 * that is certain. What an address answers and takes is left open, and `todo` says so for whoever reads the file.
 */
export function backendJson(calls: readonly CallDraft[]): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const c of calls) (paths[c.path] ??= {})[c.method.toLowerCase()] = { returns: {} };
  return { ...(calls.length === 0 ? {} : { todo: 'TODO: read from the calls in the site. Say what each one returns and takes, from your backend.' }), paths };
}
