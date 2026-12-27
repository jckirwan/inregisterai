/**
 * The canned answers of a change (`mocks`): what `contract/mock/<call>.json` is to hold. The check holds each to what its
 * call returns (IR686). A call that is taken out takes its answer with it, so no change is left with one for no call.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isFileName } from '@inregister/definition';
import type { Definition } from '@inregister/definition';

/** Where the canned answer of a call is kept. Only a name that `cannedAnswers` let through may be given. */
export const cannedFile = (call: string): string => join('contract', 'mock', `${call}.json`);

export interface Canned {
  /** By call name, the new answer, or `null` to take the file out. */
  readonly answers: Readonly<Record<string, unknown>>;
  /** Names sent that are refused, each with why. */
  readonly refused: readonly { readonly name: string; readonly message: string }[];
}

export function cannedAnswers(root: string, before: Definition, calls: Readonly<Record<string, unknown>> | undefined, mocks: Readonly<Record<string, unknown>> | undefined): Canned {
  // The files as their folder lists them: a disk that ignores capital letters would find one call's file under another's name.
  let files: ReadonlySet<string> | undefined;
  const fileThere = (name: string): boolean => {
    if (files === undefined) {
      try {
        files = new Set(readdirSync(join(root, 'contract', 'mock')));
      } catch {
        files = new Set();
      }
    }
    return files.has(`${name}.json`);
  };
  const sent = (name: string): boolean => calls !== undefined && Object.hasOwn(calls, name);
  const callThere = (name: string): boolean => (sent(name) ? calls?.[name] !== null : Object.hasOwn(before.contract.calls, name));
  const held = (name: string): boolean => Object.hasOwn(before.mocks ?? {}, name);
  const answers: Record<string, unknown> = {};
  const refused: { name: string; message: string }[] = [];
  for (const [name, call] of Object.entries(calls ?? {})) {
    if (call === null && isFileName(name) && fileThere(name)) answers[name] = null;
  }
  for (const [name, answer] of Object.entries(mocks ?? {})) {
    if (answer === undefined) continue;
    // `null` may also take out an answer left behind for a call there no longer is.
    if (isFileName(name) && (callThere(name) || (answer === null && held(name)))) answers[name] = answer;
    else refused.push({ name: name.slice(0, 80), message: `There is no call "${name.slice(0, 80)}" for a canned answer.` });
  }
  return { answers, refused };
}
