/**
 * The canned answers of a change (`mocks`): what `contract/mock/<call>.json` is to hold. The check holds each to what its
 * call returns (IR686). A call that is taken out takes its answer with it, so no change is left with one for no call.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Definition } from '@inregister/definition';

/** A call's name as part of a file's: no slash, and no dot first. */
const FILE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

/** Where the canned answer of a call is kept. Only a name that `cannedAnswers` let through may be given. */
export const cannedFile = (call: string): string => join('contract', 'mock', `${call}.json`);

export interface Canned {
  /** By call name, the new answer, or `null` to take the file out. */
  readonly answers: Readonly<Record<string, unknown>>;
  /** Names sent that are refused, each with why. */
  readonly refused: readonly { readonly name: string; readonly message: string }[];
}

export function cannedAnswers(root: string, before: Definition, calls: Readonly<Record<string, unknown>> | undefined, mocks: Readonly<Record<string, unknown>> | undefined): Canned {
  // Names every object already has, such as "constructor" and "__proto__", are no names here.
  const usable = (name: string): boolean => FILE_NAME.test(name) && !(name in {});
  const sent = (name: string): boolean => calls !== undefined && Object.hasOwn(calls, name);
  const callThere = (name: string): boolean => (sent(name) ? calls?.[name] !== null : Object.hasOwn(before.contract.calls, name));
  const held = (name: string): boolean => Object.hasOwn(before.mocks ?? {}, name);
  const answers: Record<string, unknown> = {};
  const refused: { name: string; message: string }[] = [];
  for (const [name, call] of Object.entries(calls ?? {})) {
    if (call === null && usable(name) && existsSync(join(root, cannedFile(name)))) answers[name] = null;
  }
  for (const [name, answer] of Object.entries(mocks ?? {})) {
    if (answer === undefined) continue;
    // `null` may also take out an answer left behind for a call there no longer is.
    if (usable(name) && (callThere(name) || (answer === null && held(name)))) answers[name] = answer;
    else refused.push({ name, message: `There is no call "${name}" for a canned answer.` });
  }
  return { answers, refused };
}
