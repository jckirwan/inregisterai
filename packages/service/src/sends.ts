/**
 * What a definition sends where: each visitor's login or named secret, with the API it goes to and the setting that holds
 * that API's address. A new pair needs the maintainer (record 0127). It is read from the whole definition, so it does not
 * matter which part of a change brought the pair.
 */
import { ownValue } from '@inregister/definition';
import type { Api, Definition } from '@inregister/definition';
import type { Problem } from '../../check/src/index.ts';

/** The most new pairs one answer lists. */
const MOST_SAID = 20;

interface Send {
  /** What is sent, as the refusal says it. */
  readonly what: string;
  /** The API's name, or `undefined` for the app's own backend. */
  readonly api: string | undefined;
  readonly setting: string | undefined;
}

const field = (value: unknown, name: string): unknown => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[name] : undefined);
const secretName = (value: unknown): string | undefined => {
  const name = field(value, '$secret');
  return typeof name === 'string' ? `the secret "${name}"` : undefined;
};

function sends(definition: Definition): Map<string, Send> {
  const apis: Readonly<Record<string, Api>> = definition.contract.apis ?? {};
  const out = new Map<string, Send>();
  const add = (what: string | undefined, api: string | undefined): void => {
    if (what === undefined) return;
    const setting = api === undefined ? undefined : field(field(ownValue(apis, api), 'base'), '$setting');
    const send = { what, api, setting: typeof setting === 'string' ? setting : undefined };
    out.set(JSON.stringify(send), send);
  };
  const headers = (given: unknown, api: string | undefined): void => {
    for (const value of Object.values((given ?? {}) as Record<string, unknown>)) add(secretName(value), api);
  };
  for (const [name, api] of Object.entries(apis)) {
    const session = field(api, 'session');
    const source = field(session, 'source');
    if (source === 'visitor-session') add("the visitor's login", name);
    // Another provider's adapter hands over another login.
    if (source === 'provider') add(`the visitor's login from the provider "${String(field(session, 'provider'))}"`, name);
    add(secretName(field(session, 'token')), name);
    headers(field(api, 'headers'), name);
  }
  for (const call of Object.values(definition.contract.calls)) headers(field(call, 'headers'), field(field(call, 'backend'), 'api') as string | undefined);
  return out;
}

/** A refusal for each login or secret that `after` sends to a place `before` does not. */
export function newSends(before: Definition, after: Definition): Problem[] {
  const had = sends(before);
  const added = [...sends(after)].filter(([key]) => !had.has(key)).map(([, send]) => send);
  const fix = 'Ask the maintainer (on a project, one of its owners) to send this part while signed in. Leave it out to register the rest now.';
  const said = added.slice(0, MOST_SAID).map(({ what, api, setting }): Problem => {
    const place = api === undefined ? "the app's own backend" : `the API "${api}"${setting === undefined ? '' : ` (its address is in the setting "${setting}")`}`;
    return { code: 'IR906', severity: 'error', message: `Only the maintainer may send ${what} to ${place}, where it does not go yet.`, where: api === undefined ? 'contract/calls.json' : `contract/apis.json: ${api}`, fix };
  });
  if (added.length > said.length) said.push({ code: 'IR906', severity: 'error', message: `And ${added.length - said.length} more new places for a login or a secret, which only the maintainer may add.`, where: 'contract/apis.json', fix });
  return said;
}
