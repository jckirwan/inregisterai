import { readFileSync } from 'node:fs';
import { screenOf } from './draft.ts';
import type { FindingRow, FindingsFile } from './findings.ts';

/** One backend call, as the draft contract writes it. */
export interface CallDraft {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  /** Where it came from: an RTK Query endpoint, or a call written by hand. */
  readonly from: 'rtk-query' | 'hand-written';
  readonly hook?: string;
}

const ENDPOINT = /\b([A-Za-z_$][\w$]*)\s*:\s*[A-Za-z_$][\w$]*\s*\.\s*(query|mutation)\s*[<(]/g;

function normalisePath(raw: string): string {
  const path = (raw.replace(/\$\{[^}]*\}/g, '*').split(/[?#]/)[0] ?? '').replace(/\/$/, '');
  return path.startsWith('/') || /^https?:/.test(path) ? path : `/${path}`;
}

const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The RTK Query endpoints a source file defines: name, method and path. */
export function readRtkEndpoints(source: string): Omit<CallDraft, 'from'>[] {
  const starts: { name: string; kind: string; index: number }[] = [];
  ENDPOINT.lastIndex = 0;
  for (let m = ENDPOINT.exec(source); m !== null; m = ENDPOINT.exec(source)) starts.push({ name: m[1] ?? '', kind: m[2] ?? 'query', index: m.index });
  const calls: Omit<CallDraft, 'from'>[] = [];
  starts.forEach((start, i) => {
    const body = source.slice(start.index, starts[i + 1]?.index ?? source.length);
    const url = /\burl\s*:\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1/.exec(body);
    const returned = /\bquery\s*:\s*(?:\([^)]*\)|[\w$]+)\s*=>\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1/.exec(body);
    const raw = url?.[2] ?? returned?.[2];
    if (raw === undefined) return;
    const method = /\bmethod\s*:\s*['"`](\w+)['"`]/.exec(body)?.[1]?.toUpperCase() ?? (start.kind === 'mutation' ? 'POST' : 'GET');
    calls.push({ name: start.name, method, path: normalisePath(raw), hook: `use${capitalise(start.name)}${start.kind === 'mutation' ? 'Mutation' : 'Query'}` });
  });
  return calls;
}

const HAND = /^A backend call written by hand with \w+: ([A-Z]+) (\S+?)\.$/;

/** A contract name from an address: `/api/v2/team/invitations` and POST give `team.invitations`. */
export function callName(method: string, path: string): string {
  const parts = path
    .split('/')
    .filter(p => p !== '' && p !== '*' && p !== 'api' && !/^v\d+$/.test(p) && !p.startsWith('http'))
    .map(p => p.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  const base = parts.slice(0, 2).join('.') || 'call';
  return parts.length > 1 ? base : `${base}.${method.toLowerCase()}`;
}

/** A hand-written call as the draft can write it, or the reason it cannot be written. */
export type HandCall = { readonly method: string; readonly path: string } | { readonly reason: string };

/** The first argument of the call at a finding's line: a quoted address, or what the call takes in its place. */
function addressAt(lines: readonly string[], line: number): HandCall {
  const window = lines.slice(line - 1, line + 8).join('\n');
  const first = /\b(?:fetch|axios|XMLHttpRequest|\$\.ajax)\b/.exec(window);
  // Keep to this call: stop where the next one starts.
  const next = first === null ? null : /\b(?:fetch|axios|XMLHttpRequest|\$\.ajax)\b/.exec(window.slice(first.index + first[0].length));
  const text = first === null || next === null ? window : window.slice(0, first.index + first[0].length + next.index);
  const open = /\b(?:fetch|get|post|put|patch|delete|head|request|open|ajax)\s*\(\s*/i.exec(text);
  const after = open === null ? text : text.slice(open.index + open[0].length);
  const quoted = /^(['"`])((?:(?!\1)[^\\]|\\.)*)\1/.exec(after.replace(/^(?:['"`](?:GET|POST|PUT|PATCH|DELETE|HEAD)['"`]\s*,\s*)/i, ''));
  if (quoted === null) return { reason: 'its address is not written in the call: it is a name that holds the address, so the draft cannot read it' };
  const path = (quoted[2] ?? '').replace(/^(?:\$\{[^}]*\})+/, '');
  if (!path.startsWith('/') && !/^https?:/.test(path)) return { reason: 'its address starts with a value the draft cannot read' };
  const method =
    /\bmethod\s*:\s*['"`](\w+)['"`]/i.exec(text)?.[1] ??
    /\.\s*(get|post|put|patch|delete|head)\s*\(/i.exec(text)?.[1] ??
    /\.open\(\s*['"`](\w+)['"`]/i.exec(text)?.[1] ??
    'GET';
  return { method: method.toUpperCase(), path: normalisePath(path) };
}

/** What a hand-written call finding says it is, read from its sentence, or from its line in the source when the scan found no address. */
export function readHandCall(finding: FindingRow, read: (file: string) => readonly string[] | undefined = () => undefined): HandCall {
  const m = HAND.exec(finding.what);
  if (m !== null) return { method: m[1] ?? 'GET', path: normalisePath(m[2] ?? '') };
  const lines = read(finding.file);
  if (lines === undefined) return { reason: 'its address is not in the finding and the source file could not be read' };
  return addressAt(lines, finding.line);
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

/**
 * The draft contract: every RTK endpoint the source defines, then every different call a finding says was written by hand.
 * A hand-written call whose address the scan did not keep is read again from its line with `read`.
 */
export function draftCalls(sources: readonly string[], findings: FindingsFile, read: (file: string) => readonly string[] | undefined = () => undefined): CallDraft[] {
  const seen = new Set<string>();
  const names = new Set<string>();
  const out: CallDraft[] = [];
  const add = (call: Omit<CallDraft, 'name'> & { name?: string }): void => {
    const id = `${call.method} ${call.path}`;
    if (seen.has(id)) return;
    seen.add(id);
    let name = call.name ?? callName(call.method, call.path);
    for (let n = 2; names.has(name); n++) name = `${call.name ?? callName(call.method, call.path)}-${n}`;
    names.add(name);
    out.push({ ...call, name });
  };
  for (const text of sources) for (const call of readRtkEndpoints(text)) add({ ...call, from: 'rtk-query', name: callName(call.method, call.path) });
  for (const f of findings.findings) {
    if (f.kind !== 'hand-written-call') continue;
    const call = readHandCall(f, read);
    if ('reason' in call) continue;
    const named = callName(call.method, call.path) === `call.${call.method.toLowerCase()}`;
    add({ method: call.method, path: call.path, from: 'hand-written', ...(named ? { name: `${screenOf(f.file)}.${call.method.toLowerCase()}` } : {}) });
  }
  return out;
}

export function readSources(files: readonly string[]): string[] {
  return files.map(f => readFileSync(f, 'utf8'));
}

/** The contract file's content. */
export function callsJson(calls: readonly CallDraft[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const c of calls) {
    out[c.name] = {
      purpose: `TODO: say what ${c.method} ${c.path} is for.`,
      backend: { method: c.method, path: c.path },
    };
  }
  return out;
}
