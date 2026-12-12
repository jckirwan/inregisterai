import { readFileSync } from 'node:fs';
import type { FindingsFile } from './findings.ts';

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

/** The draft contract: every RTK endpoint the source defines, then every different call a finding says was written by hand. */
export function draftCalls(sources: readonly string[], findings: FindingsFile): CallDraft[] {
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
    const m = HAND.exec(f.what);
    if (m !== null) add({ method: m[1] ?? 'GET', path: normalisePath(m[2] ?? ''), from: 'hand-written' });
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
