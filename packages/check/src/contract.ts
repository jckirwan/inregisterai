import { ALLOWED_HEADERS, fileFields, isAllowedHeader, isBind, isRead, isPage, isShaped, provides, schemaAt, sentAs, sliceOfPath, STATE_KEEPS, validate, ownValue } from '@inregister/definition';
import type { Action, Bind, Call, Definition, PageCard, Schema } from '@inregister/definition';
import { error, plainIssues, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { traceValues } from './address-flow.ts';
import type { Trace } from './address-flow.ts';
import { checkAddress } from './address-state.ts';
import { checkKeys } from './keys.ts';
import { checkOwners } from './owners.ts';
import { checkPaged } from './paged.ts';
import { checkSession } from './session.ts';
import { allCards, follow, walkCard } from './walk.ts';
import { closestIn, ownerOf, pagesUsing } from './lookup.ts';

/**
 * Contract.
 *
 * IR685 a call's path does not start with one "/", or holds what would change the address it is added to
 * IR601 a call names a backend method and path the backend does not have
 * IR602 the backend does not return what the frontend says the call returns
 * IR603 the call does not send what the backend says it takes
 * IR604 a page's data names a call that does not exist
 * IR605 an action names a call that does not exist
 * IR606 a page hands a block the result of a call, and the call does not give what the block expects (raised in structure.ts)
 * IR607 a page hands a block the result of a call, and the backend no longer gives what the block expects
 * IR608 an action sets shared state that does not exist
 * IR362 an edit of a list in "sets" (`$put`, `$change`, `$drop`) is not one, or its list is not a list of groups with a `key` (0187)
 * IR363 `before` or `failed` is not a list edit, is on an action with no call, or reads `result.` (0211)
 * IR609 a value an action sets is bound to something that is not there (`args.` not in what it takes, `result.` not in what its call returns)
 * IR610 a value an action sets does not fit the shape of the state
 * IR611 a slice of shared state asks to be kept or shared in a way no target knows
 * IR612 a name in shared state, an owner, a slice (one dot allowed) or one of its fields, is not a plain identifier (checked in owners.ts)
 * IR621 an action whose call only reads sets state from what the call returned (the cache holds the answer)
 * IR622 `invalidates` names a call that does not exist or does not read
 * IR623 a call's `fresh` or `wait` is outside its range (also owners and budgets, in owners.ts)
 * IR628 a call's `changes` is on a call that does not read, or `by` names a field that is not in what the call takes
 * IR629 `inregister.json` still has "rtk": true; the Redux Toolkit client is no longer written
 * IR614 to IR627 owners, tiers and what a page activates (owners.ts)
 * IR613 a call's path has a {blank} that what the call takes does not name
 * IR632 a header is not filled from a setting or a secret the site gives (a value typed into the definition, or a malformed one)
 * IR633 a call names an API that contract/apis.json does not have, or an API's base is not a setting
 * IR634 a fixed value is a secret, is not a plain value or a setting, or is also something the call takes
 * IR635 a page's data names a map that does not exist or is not for its call, or a map names a call that does not exist
 * IR640 to IR657 the signed-in visitor and the gateway (session.ts and here, record 0060)
 * IR658 to IR663 fields kept in the page's address (address-state.ts, record 0073)
 * IR664 to IR669 a page's call that follows shared state (paged.ts, record 0088)
 * IR674 a call does not say what it returns
 * IR676 a slice, an action or a call has a field it does not have (keys.ts)
 * IR675 a backend operation a call uses has "returns": {}, so it is not compared (a warning)
 * IR673 a call with no method and path names no API, or a call with them also says whether it reads (record 0096)
 * IR670 a visitor's value reaches a slice not marked as theirs (session.ts, record 0092)
 * IR686 a canned answer in contract/mock/ does not fit what its call returns, or is for a call there is not
 * IR687 a call's `changes.version` is not a number at the top of what the call returns (record 0148)
 * IR688 an action whose call writes, and that `invalidates` a call with `changes`, gives no `version`, or an action's `version` is not a number, or a list of numbers, at the top of what its writing call returns, or has no call to compare it with (record 0148)
 * IR689 a call has `changes` and does not say where its version is (record 0148)
 * IR690 a file is somewhere other than the top of what a writing call takes, so it would be kept, drawn or lost (record 0158)
 */
export function checkContract(definition: Definition): Problem[] {
  const out = problemList();
  checkCalls(definition, out);
  checkFiles(definition, out);
  checkApis(definition, out);
  checkReferences(definition, out);
  checkMaps(definition, out);
  checkNames(definition, out);
  checkSets(definition, out);
  checkSlices(definition, out);
  checkKeys(definition, out);
  // The trace of where values go is worked out once, and both rules that need it read it.
  let traced: Trace | undefined;
  const trace = (): Trace => (traced ??= traceValues(definition));
  checkAddress(definition, out, trace);
  checkOwners(definition, out);
  checkCache(definition, out);
  checkSession(definition, out, trace);
  checkPaged(definition, out);
  checkMocks(definition, out);
  for (const card of allCards(definition)) {
    if (isPage(card)) checkPageAgainstBackend(definition, card, out);
  }
  return out;
}

/**
 * A canned answer stands in for the backend's own, so it is held to what the call returns, as a real one is when it arrives.
 * A map is given the same answer, so a mapped call's is held to it too.
 */
function checkMocks(definition: Definition, out: Problem[]): void {
  for (const [name, answer] of Object.entries(definition.mocks ?? {})) {
    const where = `contract/mock/${name}.json`;
    const call = ownValue(definition.contract.calls, name);
    if (call === undefined) {
      const [near] = closestIn(definition, name, definition.contract.calls, 1);
      const named = near === undefined ? 'Name the file after a call in contract/calls.json, or delete it.' : `Name the file after a call, such as "${near}.json", or delete it.`;
      out.push(error('IR686', `The canned answer "${name}" is for a call the contract does not have.`, where, `${named} At the door, send "mocks": { "${name}": null }.`));
      continue;
    }
    if (call.returns === undefined) continue;
    const faults = validate(answer, call.returns, 'answer');
    if (faults.length > 0) out.push(error('IR686', `The canned answer of "${name}" does not fit what the call returns: ${faults.slice(0, 3).join('; ')}.`, where, `Write the answer the way the backend sends it, or correct "returns" on the call if the backend changed. At the door, send the new answer as "mocks": { "${name}": ... } in the same change, or null to take it out. In the files, it is ${where}.`));
  }
}

const isNumber = (field: Schema | undefined): boolean => field?.type === 'integer' || field?.type === 'number';
const isNumbers = (field: Schema | undefined): boolean => field?.type === 'array' && isNumber(field.items);

/** The fields at the top of an answer that can say a version. An answer that is a list has no fields, so it has none. */
function versionFields(returns: Schema, fits: (field: Schema | undefined) => boolean): string[] {
  const fields = returns.type === 'object' ? (returns.properties ?? {}) : {};
  return Object.keys(fields).filter(name => fits(ownValue(fields, name)));
}

/** Why a field cannot be the one an answer says its version in. Undefined when it can. */
function versionFault(version: unknown, returns: Schema, fits: (field: Schema | undefined) => boolean, kind: string): string | undefined {
  if (typeof version !== 'string') return 'which is not the name of a field';
  if (versionFields(returns, fits).includes(version)) return undefined;
  if (returns.type !== 'object') return 'but what it returns is not an object with fields, so it has no place for one';
  return ownValue(returns.properties, version) === undefined ? 'but what it returns has no such field at the top' : `but that field is not ${kind}`;
}

/** What a writer does to give a reading call a version: in the contract, and in the backend. */
function versionFix(name: string, call: Call): string {
  const fits = versionFields(call.returns, isNumber);
  const by = Array.isArray(call.changes?.by) ? JSON.stringify(call.changes.by) : '[]';
  const field = fits[0] ?? 'version';
  const named = `write "changes": { "by": ${by}, "version": "${field}" }`;
  const sends = 'The backend must give a whole number, 0 or more, that grows with every change to that answer, and send the same number as "version" with POST /changed.';
  if (fits.length > 0) return `If ${quoteList(fits)} holds the version of the data, ${named}. ${sends}`;
  const wrap = call.returns.type === 'object' ? 'Add "version": "integer" at the top of "returns"' : 'Have the call return an object, such as { "items": [...], "version": "integer" } in place of the list, and bind pages to the list inside it';
  return `${wrap}, and ${named} on "${name}". ${sends} If the backend cannot, take "changes" out: the answer is then asked for again when its "fresh" time has passed.`;
}

/** The field a reading call says its version in. A page compares it with the version the backend signals, so a call followed live has one. */
function checkVersion(name: string, call: Call, where: string, out: Problem[]): void {
  // A call that does not say what it returns is told so on its own (IR674).
  if (call.returns === undefined) return;
  const version: unknown = call.changes?.version;
  if (version === undefined) {
    out.push(error('IR689', `The call "${name}" says the backend can tell it changed, but not where its answer says which version it is, so a page cannot know which change it has.`, `${where}.changes`, versionFix(name, call)));
    return;
  }
  const fault = versionFault(version, call.returns, isNumber, 'a number');
  if (fault !== undefined) out.push(error('IR687', `The call "${name}" says the version of its data is in ${JSON.stringify(version)}, ${fault}.`, `${where}.changes.version`, versionFix(name, call)));
}

/** The field an action's answer says the versions of its change in. They are compared with the answers of the calls it makes old. */
function checkActionVersion(name: string, action: Action, calls: Readonly<Record<string, Call>>, where: string, out: Problem[]): void {
  const version: unknown = action.version;
  const say = (message: string, fix: string): void => void out.push(error('IR688', message, `${where}.version`, fix));
  const takeOut = 'Or take "version" out.';
  const followed = (action.invalidates ?? []).filter(one => ownValue(calls, one)?.changes !== undefined);
  const call = action.call === undefined ? undefined : ownValue(calls, action.call);
  const fits = (field: Schema | undefined): boolean => isNumber(field) || isNumbers(field);
  const sends = 'The backend must answer with the version its own change made, or a list with the version of every entry it changed: the same numbers it sends with POST /changed.';
  if (version === undefined) {
    // An action that changes only what the page holds, or only reads, makes no version.
    if (call === undefined || call.returns === undefined || isRead(call) || followed.length === 0) return;
    const [field] = versionFields(call.returns, fits);
    const add = field === undefined ? `Add "version": "integer" (or ["integer"] for several entries) at the top of what "${action.call ?? ''}" returns, and write "version": "version" on the action.` : `If "${field}" holds it, write "version": "${field}" on the action.`;
    return say(`The action "${name}" makes ${quoteList(followed)} out of date, which the backend also signals, but does not say which version its change made. A page would ask twice for one change.`, `${add} ${sends}`);
  }
  if (action.call === undefined) return say(`The action "${name}" says which version its change made, but it makes no call, so there is no answer to read it from.`, `Name the "call" that makes the change. ${takeOut}`);
  // A call that is not there, or does not say what it returns, is told so on its own (IR605, IR674).
  if (call === undefined || call.returns === undefined) return;
  if (isRead(call)) return say(`The action "${name}" says which version its change made, but its call "${action.call}" only reads, so it changes nothing.`, `Put "version" on an action whose call writes. ${takeOut}`);
  const fault = versionFault(version, call.returns, fits, 'a number or a list of numbers');
  if (fault !== undefined) {
    const named = versionFields(call.returns, fits);
    const fix = named.length === 0 ? `Add "version": "integer" (or ["integer"] for several entries) at the top of what "${action.call}" returns, and name it.` : `Name the field at the top of the answer that holds it: ${quoteList(named)}.`;
    return say(`The action "${name}" says the version its change made is in ${JSON.stringify(version)} of what "${action.call}" returns, ${fault}.`, `${fix} ${sends}`);
  }
  const old = action.invalidates ?? [];
  if (old.length === 0) return say(`The action "${name}" says which version its change made, but it makes no call out of date, so there is nothing to compare it with.`, `Name the reading calls it changes in "invalidates". ${takeOut}`);
  if (followed.length > 0) return;
  say(`The action "${name}" says which version its change made, but the backend signals no call in its "invalidates", so there is nothing to compare it with.`, `Give ${quoteList(old)} a "changes" with a "version", such as "changes": { "by": [], "version": "version" }. ${takeOut}`);
}

/** Where in a shape a file is, as a dotted path, or nothing. */
function fileIn(shape: unknown, at = ''): string | undefined {
  if (typeof shape !== 'object' || shape === null) return undefined;
  const { type, properties, items, values } = shape as Schema;
  if (type === 'file') return at;
  const inner: (readonly [string, unknown])[] = [...Object.entries(properties ?? {}), ['[]', items], ['[key]', values]];
  for (const [name, one] of inner) {
    const found = fileIn(one, at === '' ? name : `${at}.${name}`);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** A file goes from a form to a call that writes, and nowhere else: not into state, a setting, an answer or an address. */
function checkFiles(definition: Definition, out: Problem[]): void {
  const { calls, actions, state, maps, backend } = definition.contract;
  const fix = 'Give the file to a call that writes, at the top of its "takes", such as "takes": { "cv": "file" }. The page needs no more than a "file-field" with that "name": the call is handed the file as it is sent. To show it later, have the backend store it and answer with its address.';
  const refuse = (what: string, shape: unknown, where: string): void => {
    const found = fileIn(shape);
    if (found !== undefined) out.push(error('IR690', `${what} has a file${found === '' ? '' : ` in "${found}"`}, and only a call that writes can take one.`, where, fix));
  };
  for (const [name, call] of Object.entries(calls)) {
    const where = `contract/calls.json: ${name}`;
    refuse(`What the call "${name}" returns`, call.returns, `${where}.returns`);
    const fields = fileFields(call.takes);
    const rest = Object.fromEntries(Object.entries(call.takes?.properties ?? {}).filter(([field]) => !fields.includes(field)));
    refuse(`Inside a group or a list, what the call "${name}" takes`, { ...call.takes, properties: rest }, `${where}.takes`);
    if (fields.length === 0) continue;
    const { method, path } = sentAs(call);
    if (isRead(call) || ['GET', 'HEAD', 'DELETE'].includes(method)) {
      out.push(error('IR690', `The call "${name}" takes the file "${fields[0] ?? ''}", but it ${isRead(call) ? 'only reads' : `is a ${method}, which carries what it takes in its address`}.`, `${where}.takes.${fields[0] ?? ''}`, 'Send a file with a call that writes, by POST, PUT or PATCH, or with "reads": false.'));
    }
    const blank = fields.find(field => path.includes(`{${field}}`));
    if (blank !== undefined) out.push(error('IR690', `The call "${name}" puts the file "${blank}" in its path.`, `${where}.takes.${blank}`, 'Take the file out of the path. It is sent beside the rest of the input.'));
  }
  for (const [path, operations] of Object.entries(backend.paths)) {
    for (const [method, operation] of Object.entries(operations)) refuse(`What ${method.toUpperCase()} ${path} returns`, operation.returns, `contract/backend.json: ${path}.${method}.returns`);
  }
  for (const [name, action] of Object.entries(actions)) refuse(`What the action "${name}" takes`, action.takes, `${fileOf(definition, 'actions', name)}: actions.${name}.takes`);
  for (const [name, slice] of Object.entries(state)) refuse(`The shared state "${name}"`, slice.shape, `${fileOf(definition, 'slices', name)}: slices.${name}.shape`);
  for (const [name, map] of Object.entries(maps ?? {})) refuse(`What the map "${name}" gives`, map.shape, `contract/maps.json: ${name}.shape`);
  for (const [name, helper] of Object.entries(definition.helpers)) for (const part of ['value', 'takes', 'returns'] as const) refuse(`The helper "${name}"`, helper[part], `helpers.json: ${name}.${part}`);
  for (const card of allCards(definition)) {
    if (isPage(card)) continue;
    refuse(`A setting of "${card.name}"`, card.props, `${card.file}: props`);
    for (const [event, shape] of Object.entries(card.events ?? {})) refuse(`The event "${event}" of "${card.name}"`, shape, `${card.file}: events.${event}`);
    for (const [local, value] of Object.entries(card.local ?? {})) refuse(`The local value "${local}" of "${card.name}"`, value.shape, `${card.file}: local.${local}`);
  }
}

/** The cache: what a call may say about itself, and which actions may touch it. */
function checkCache(definition: Definition, out: Problem[]): void {
  const calls = definition.contract.calls;
  for (const [name, call] of Object.entries(calls)) {
    const where = `contract/calls.json: ${name}`;
    if (call.changes !== undefined) {
      const by = call.changes.by;
      if (!isRead(call)) {
        out.push(error('IR628', `The call "${name}" says the backend can tell it changed, but it does not read, so nothing is cached for it.`, `${where}.changes`, 'Put "changes" only on a call that reads (GET, or "reads": true).'));
      } else if (!Array.isArray(by) || by.some(field => typeof field !== 'string')) {
        out.push(error('IR628', `The call "${name}" has a "changes" whose "by" is not a list of field names.`, `${where}.changes.by`, 'Write "changes": { "by": ["teamId"], "version": "version" }, or an empty list for "all of it".'));
      } else {
        for (const field of by) {
          if (ownValue(call.takes?.properties, field) === undefined) {
            out.push(error('IR628', `The call "${name}" says its entries are picked out by "${field}", but what it takes has no "${field}".`, `${where}.changes.by`, `List only fields from what "${name}" takes${call.takes === undefined ? ', which is nothing' : ''}.`));
          }
        }
      }
      if (isRead(call)) checkVersion(name, call, where, out);
    }
    if (call.fresh !== undefined && !(typeof call.fresh === 'number' && Number.isFinite(call.fresh) && call.fresh >= 0 && call.fresh <= 86400)) {
      out.push(error('IR623', `The call "${name}" has "fresh" set to ${JSON.stringify(call.fresh)}, which is outside 0 to 86400 seconds.`, `${where}.fresh`, 'Use a number of seconds from 0 to 86400.'));
    }
    if (call.wait !== undefined && !(typeof call.wait === 'number' && Number.isFinite(call.wait) && call.wait >= 100 && call.wait <= 15000)) {
      out.push(error('IR623', `The call "${name}" has "wait" set to ${JSON.stringify(call.wait)}, which is outside 100 to 15000 milliseconds.`, `${where}.wait`, 'Use a number of milliseconds from 100 to 15000.'));
    }
  }
  for (const owner of Object.values(definition.owners)) {
    for (const [name, action] of Object.entries(owner.actions)) {
      const where = `${owner.file}: ${name}`;
      const call = action.call === undefined ? undefined : ownValue(calls, action.call);
      if (call !== undefined && isRead(call)) {
        for (const [path, value] of Object.entries(action.sets ?? {})) {
          if (!boundIn(value).some(one => one.startsWith('result.'))) continue;
          out.push(error('IR621', `The action "${name}" sets "${path}" from what the reading call "${action.call ?? ''}" returned, which would keep a copy of the answer in shared state.`, `${where}.sets.${path}`, 'Read the call through the page\'s "data". The cache holds the answer, and shared state holds only what drives the call.'));
        }
      }
      for (const wanted of action.invalidates ?? []) {
        const target = ownValue(calls, wanted);
        if (target === undefined) {
          out.push(error('IR622', `The action "${name}" says it makes "${wanted}" out of date, but there is no call named that.`, `${where}.invalidates`, missingCallFix(definition, wanted)));
        } else if (!isRead(target)) {
          out.push(error('IR622', `The action "${name}" says it makes "${wanted}" out of date, but that call does not read, so nothing is cached for it.`, `${where}.invalidates`, 'Name a call that reads (GET, or "reads": true) from contract/calls.json.'));
        }
      }
      checkActionVersion(name, action, calls, where, out);
    }
  }
  if (definition.manifest.rtk === true) {
    out.push(warning('IR629', 'inregister.json still has "rtk": true, but the Redux Toolkit client is no longer written.', 'inregister.json: rtk', 'Take "rtk" out, and read calls with useQuery from the React adapter. Actions run with the layer\'s run, which also marks the calls in "invalidates" out of date.'));
  }
}

/** The file the owner of this slice, or action, is written in. */
function fileOf(definition: Definition, kind: 'slices' | 'actions', name: string): string {
  return ownerOf(definition, kind, name)?.file ?? 'contract/state.json';
}

/** How each slice of shared state is kept and shared must be something every target knows how to do. */
function checkSlices(definition: Definition, out: Problem[]): void {
  for (const [name, slice] of Object.entries(definition.contract.state)) {
    const where = `${fileOf(definition, 'slices', name)}: ${name}`;
    // The file is plain JSON, so the values can be anything, whatever the type says.
    const keep: unknown = slice.keep;
    const share: unknown = slice.shareAcrossTabs;
    if (keep !== undefined && !STATE_KEEPS.some(known => known === keep)) {
      out.push(error('IR611', `The shared state "${name}" asks to be kept as ${JSON.stringify(keep)}, which is not a way state can be kept.`, `${where}.keep`, `Use one of ${quoteList(STATE_KEEPS)}, or leave "keep" out to keep it as long as the page.`));
    }
    if (share !== undefined && typeof share !== 'boolean') {
      out.push(error('IR611', `The shared state "${name}" has "shareAcrossTabs" set to ${JSON.stringify(share)}, which is not yes or no.`, `${where}.shareAcrossTabs`, 'Set "shareAcrossTabs" to true or false.'));
    }
  }
}

type Operation = { readonly takes?: Schema; readonly returns: Schema };

function backendFor(definition: Definition, callName: string): Operation | undefined {
  const call = ownValue(definition.contract.calls, callName);
  // A call to another API has no backend description to compare with.
  if (call === undefined || call.backend.api !== undefined || call.backend.method === undefined) return undefined;
  return ownValue(ownValue(definition.contract.backend.paths, call.backend.path), call.backend.method.toLowerCase());
}

function affected(definition: Definition, callName: string): string {
  const pages = pagesUsing(definition, callName);
  if (pages.length === 0) return '';
  return ` ${quoteList(pages)} ${pages.length === 1 ? 'depends' : 'depend'} on this call.`;
}

/** `"returns": {}` in backend.json says nothing yet, as in a draft made from a site's calls, so nothing is compared with it. */
const unsaid = (schema: Schema | undefined): boolean => schema === undefined || Object.keys(schema).length === 0;

/** A call says how it is made in one of two ways: a method and a path, or its API and whether it reads (0096). */
function checkNamed(name: string, call: Call, where: string, out: Problem[]): void {
  // The file is plain JSON, so both can be there, whatever the type says.
  const backend: Readonly<Record<string, unknown>> = { ...call.backend };
  if (backend['reads'] === undefined) return;
  if (backend['method'] !== undefined || backend['path'] !== undefined) {
    out.push(error('IR673', `The call "${name}" has a method or a path, and also says "reads". The method already says whether it reads.`, `${where}.backend.reads`, 'Take "reads" out. Keep it only for a call with no method and no path, which the site sends with a connector, such as a GraphQL one.'));
  } else if (backend['api'] === undefined) {
    out.push(error('IR673', `The call "${name}" has no method and no path, and does not say which API it goes to, so no connector can be found for it.`, `${where}.backend`, 'Name its "api", and declare that API in contract/apis.json. A GraphQL backend of your own is declared there too.'));
  }
}

/** One "/" and then a path: no second "/", no backslash, space, control character, "#" or "." and ".." step. */
function staysOnItsAddress(path: string): boolean {
  if (!/^\/(?!\/)[^\\\u0000-\u0020\u007f#]*$/.test(path)) return false;
  return !path.replace(/%2e/gi, '.').replace(/%2f/gi, '/').replace(/%5c/gi, '/').split(/[\\/]/).some(step => /^\.\.?(?:;|%3b|\?|$)/i.test(step));
}

/** A path is added to the backend's or the API's address as it is, so it must stay under it. */
function checkPath(name: string, call: Call, where: string, out: Problem[]): void {
  if (call.backend.method === undefined || staysOnItsAddress(String(call.backend.path))) return;
  out.push(error('IR685', `The call "${name}" has a path that is not a plain path under its address.`, `${where}.backend.path`, 'Start it with one "/", such as "/plans/{id}", with no backslash, space, "#" or "." and ".." step. The address itself comes from the setting of the API, or from the client\'s "baseUrl".'));
}

function checkCalls(definition: Definition, out: Problem[]): void {
  // One warning for each operation the backend says nothing about, however many calls use it.
  const unsaidSaid = new Set<string>();
  for (const [name, call] of Object.entries(definition.contract.calls)) {
    const where = `contract/calls.json: ${name}`;
    const backend = backendFor(definition, name);
    checkNamed(name, call, where, out);
    checkPath(name, call, where, out);
    // The client holds every answer to "returns", a REST call's and a connector's alike (0096), so none may leave it out.
    if (call.returns === undefined) {
      out.push(error('IR674', `The call "${name}" does not say what it returns, so no answer of it can be checked.`, `${where}.returns`, 'Add "returns" with the shape of the answer. Where it is not known yet, write "returns": {}, and say the shape before a page reads it.'));
    }
    const { method, path } = sentAs(call);
    const address = `${method} ${path}`;
    for (const blank of path.matchAll(/\{([^}]*)\}/g)) {
      const field = blank[1] ?? '';
      const named = ownValue(call.takes?.properties, field);
      if (call.fixed !== undefined && Object.hasOwn(call.fixed, field)) continue;
      if (named === undefined || !(call.takes?.required ?? []).includes(field)) {
        out.push(
          error(
            'IR613',
            `The call "${name}" goes to ${path}, but what it takes has no required "${field}" to fill the blank {${field}}.`,
            where,
            `Add "${field}" to what "${name}" takes, as a required string or number. The client puts it in the path.`,
          ),
        );
      }
    }
    checkHeaders(call.headers, `${where}.headers`, out);
    checkFixed(name, call, where, out);
    if (call.backend.api !== undefined) {
      if (!Object.hasOwn(definition.contract.apis ?? {}, call.backend.api)) {
        const close = closestIn(definition, call.backend.api, definition.contract.apis ?? {});
        out.push(error('IR633', `The call "${name}" goes to the API "${call.backend.api}", which contract/apis.json does not have.`, `${where}.backend.api`, close.length > 0 ? `Use an API that exists. The closest are ${quoteList(close)}.` : `Add "${call.backend.api}" to contract/apis.json, with its purpose and the setting that gives its address.`));
      }
      // Another API has no backend description. What the call takes and gives is still checked against every page and
      // action that uses it, and each answer against "returns" when it arrives.
      continue;
    }
    // With no API it is already refused, and it has no path to look for.
    if (call.backend.method === undefined) continue;
    if (backend === undefined) {
      out.push(error('IR601', `The call "${name}" goes to ${address}, which the backend does not have.${affected(definition, name)}`, where, 'Check the method and path against contract/backend.json.'));
      continue;
    }
    if (unsaid(backend.returns)) {
      if (!unsaidSaid.has(address)) {
        out.push(warning('IR675', `The backend description does not say what ${address} returns, so what the call "${name}" promises, and what pages read from it, is not compared with the backend.`, where, 'Write what it returns, from your backend.'));
      }
      unsaidSaid.add(address);
    }
    const returned = unsaid(backend.returns) || call.returns === undefined ? [] : provides(backend.returns, call.returns);
    if (returned.length > 0) {
      out.push(
        error(
          'IR602',
          `The backend does not return what the call "${name}" promises: ${plainIssues(returned)}.${affected(definition, name)}`,
          where,
          `The backend may have dropped or renamed a field. Agree the change with the backend, then update "${name}" and the blocks that use it.`,
        ),
      );
    }
    const sent = backend.takes === undefined ? [] : provides(call.takes ?? {}, backend.takes);
    if (sent.length > 0) {
      out.push(error('IR603', `The call "${name}" does not send what the backend needs at ${address}: ${plainIssues(sent)}.`, where, `Make what "${name}" takes match what the backend takes.`));
    }
  }
}

/** Is this `{ "$setting": name }` or `{ "$secret": name }`, with nothing else but the fields allowed? */
function providedKind(value: unknown, extra: readonly string[] = []): 'setting' | 'secret' | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const kind = '$setting' in record ? 'setting' : '$secret' in record ? 'secret' : undefined;
  if (kind === undefined) return undefined;
  const name = record[`$${kind}`];
  if (typeof name !== 'string' || !/^[A-Za-z][A-Za-z0-9._-]*$/.test(name)) return undefined;
  if (Object.keys(record).some(field => field !== `$${kind}` && !extra.includes(field))) return undefined;
  if ('prefix' in record && typeof record['prefix'] !== 'string') return undefined;
  return kind;
}

/** A header comes from a setting or a secret the site gives. A value typed into the definition would be seen by everyone who reads it. */
function checkHeaders(headers: unknown, where: string, out: Problem[]): void {
  if (headers === undefined) return;
  if (typeof headers !== 'object' || headers === null || Array.isArray(headers)) {
    out.push(error('IR632', 'The headers are not an object of header names.', where, 'Write "headers": { "Authorization": { "$secret": "cms.token", "prefix": "Bearer " } }.'));
    return;
  }
  for (const [header, value] of Object.entries(headers)) {
    if (!/^[A-Za-z0-9-]+$/.test(header)) {
      out.push(error('IR632', `"${header}" is not a header name.`, `${where}.${header}`, 'Use letters, digits and hyphens, such as "Authorization".'));
    } else if (!isAllowedHeader(header)) {
      out.push(error('IR655', `The header "${header}" is not one a call may send. Only headers about what is asked are sent, never where the request goes, how it is framed, or which method it is.`, `${where}.${header}`, `Use one of ${quoteList(ALLOWED_HEADERS)}, or a header of the API's own such as "X-Api-Version".`));
    } else if (providedKind(value, ['prefix']) === undefined) {
      out.push(
        error(
          'IR632',
          typeof value === 'string' ? `The header "${header}" is typed into the definition, where everyone who reads it can see it.` : `The header "${header}" is not a setting or a secret the site gives.`,
          `${where}.${header}`,
          'Fill it from what the site gives: { "$secret": "<name>" } for a token, { "$setting": "<name>" } for anything else, with "prefix" for text before it. A fixed value such as a content type goes in "fixed".',
        ),
      );
    }
  }
}

/** Fixed values: plain values or settings, never a secret, and not something the call also takes. */
function checkFixed(name: string, call: Call, where: string, out: Problem[]): void {
  const fixed: unknown = call.fixed;
  if (fixed === undefined) return;
  if (typeof fixed !== 'object' || fixed === null || Array.isArray(fixed)) {
    out.push(error('IR634', `The call "${name}" has a "fixed" that is not an object of fields.`, `${where}.fixed`, 'Write "fixed": { "content_type": "page" }.'));
    return;
  }
  for (const [field, value] of Object.entries(fixed)) {
    const at = `${where}.fixed.${field}`;
    const isObjectValue = typeof value === 'object' && value !== null && !Array.isArray(value);
    if (isObjectValue && '$secret' in value) {
      const secret = String((value as { $secret: unknown }).$secret);
      out.push(error('IR634', `The call "${name}" sends the secret "${secret}" as the fixed value "${field}", which would put it in the address or the body.`, at, `Send a secret only in a header, such as "headers": { "Authorization": { "$secret": "${secret}", "prefix": "Bearer " } }.`));
    } else if (isObjectValue && providedKind(value) !== 'setting') {
      out.push(error('IR634', `The fixed value "${field}" of the call "${name}" is an object that is not a setting.`, at, 'Use a plain value (text, a number, yes or no, or a list of them), or { "$setting": "<name>" }.'));
    } else if (ownValue(call.takes?.properties, field) !== undefined) {
      out.push(error('IR634', `The call "${name}" fixes "${field}" and also takes it, so it is not clear which is sent.`, at, `Take "${field}" out of what "${name}" takes, or out of "fixed".`));
    }
  }
}

/** Each API says where it is with a setting, and its headers come from what the site gives. */
function checkApis(definition: Definition, out: Problem[]): void {
  for (const [name, api] of Object.entries(definition.contract.apis ?? {})) {
    const where = `contract/apis.json: ${name}`;
    if (providedKind(api.base) !== 'setting') {
      out.push(error('IR633', `The API "${name}" does not say where it is with a setting.`, `${where}.base`, `Write "base": { "$setting": "${name}.url" }, and give that setting when the site makes the client.`));
    }
    checkHeaders(api.headers, `${where}.headers`, out);
  }
}

/**
 * A setting or a secret is filled in only where the gateway and the client fill it in: an API's `base`, its session's
 * `token`, a header's value, and a call's fixed value. Named anywhere else, it would be sent as it is, or read by
 * something that does not check it, and the token binding could not tell (IR657).
 */
function isReference(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && ('$setting' in value || '$secret' in value);
}
function checkReferences(definition: Definition, out: Problem[]): void {
  const walk = (value: unknown, path: string, filled: (path: string) => boolean): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`, filled));
      return;
    }
    if (typeof value !== 'object' || value === null) return;
    if (isReference(value) && !filled(path)) {
      const named = String((value as Record<string, unknown>)['$secret'] ?? (value as Record<string, unknown>)['$setting']);
      out.push(error('IR657', `"${named}" is named at ${path}, where nothing fills it in.`, path, 'Name a setting or a secret only as an API\'s "base", its session\'s "token", a header\'s value, or a call\'s fixed value.'));
      return;
    }
    for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`, filled);
  };
  for (const [name, api] of Object.entries(definition.contract.apis ?? {})) {
    const at = `contract/apis.json: ${name}`;
    walk(api, at, path => path === `${at}.base` || path === `${at}.session.token` || /^\.headers\.[^.[]+$/.test(path.slice(at.length)));
  }
  for (const [name, call] of Object.entries(definition.contract.calls)) {
    const at = `contract/calls.json: ${name}`;
    walk(call, at, path => /^\.(headers|fixed)\.[^.[]+$/.test(path.slice(at.length)));
  }
}

/** A map names the call it is for, and a page that uses a map uses it with that call. */
function checkMaps(definition: Definition, out: Problem[]): void {
  const maps = definition.contract.maps ?? {};
  for (const [name, map] of Object.entries(maps)) {
    if (ownValue(definition.contract.calls, map.from) === undefined) {
      out.push(error('IR635', `The map "${name}" turns the answer of "${map.from}", but there is no call named that.`, `contract/maps.json: ${name}.from`, missingCallFix(definition, map.from)));
    }
  }
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    for (const [dataName, item] of Object.entries(card.data ?? {})) {
      if (item.map === undefined) continue;
      const map = Object.hasOwn(maps, item.map) ? maps[item.map] : undefined;
      const where = `${card.file}: data.${dataName}.map`;
      if (map === undefined) {
        const close = closestIn(definition, item.map, maps);
        out.push(error('IR635', `"${card.name}" turns its "${dataName}" data with a map named "${item.map}", which contract/maps.json does not have.`, where, close.length > 0 ? `Use a map that exists. The closest are ${quoteList(close)}.` : 'Add the map to contract/maps.json, with the call it is for and the shape it gives, and register its code with the contract layer.'));
      } else if (map.from !== item.call) {
        out.push(error('IR635', `"${card.name}" turns the answer of "${item.call}" with the map "${item.map}", which is for "${map.from}".`, where, `Use a map whose "from" is "${item.call}", or get "${dataName}" from "${map.from}".`));
      }
    }
  }
}

function missingCallFix(definition: Definition, wanted: string): string {
  const close = closestIn(definition, wanted, definition.contract.calls);
  return close.length > 0 ? `Use a call that exists. The closest are ${quoteList(close)}.` : 'Add the call to contract/calls.json first.';
}

function checkNames(definition: Definition, out: Problem[]): void {
  const calls = definition.contract.calls;
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    for (const [name, item] of Object.entries(card.data ?? {})) {
      if (ownValue(calls, item.call) !== undefined) continue;
      out.push(error('IR604', `"${card.name}" gets its "${name}" data from a call named "${item.call}", which does not exist.`, `${card.file}: data.${name}`, missingCallFix(definition, item.call)));
    }
  }
  for (const [name, action] of Object.entries(definition.contract.actions)) {
    if (action.call === undefined || ownValue(calls, action.call) !== undefined) continue;
    out.push(error('IR605', `The action "${name}" is carried out by a call named "${action.call}", which does not exist.`, `${fileOf(definition, 'actions', name)}: ${name}`, missingCallFix(definition, action.call)));
  }
}

/** Every path a value in `sets` is bound to, inside a list edit too. */
function boundIn(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return [];
  return isBind(value) ? [value.$bind] : Object.values(value).flatMap(boundIn);
}

/** The shape of the state field an action sets, when the path is good and the shape is known. */
function stateField(definition: Definition, action: string, path: string, where: string, out: Problem[]): Schema | undefined {
  const slices = definition.contract.state;
  const found0 = sliceOfPath(slices, path);
  const sliceName = found0?.slice ?? path.split('.')[0] ?? '';
  const rest = found0?.rest ?? path.split('.').slice(1);
  const slice = ownValue(slices, sliceName);
  if (slice === undefined) {
    const close = closestIn(definition, sliceName, slices);
    const fix = close.length > 0 ? `Use shared state that exists. The closest are ${quoteList(close)}.` : 'Add the state to an owner in state/<owner>.json first.';
    out.push(error('IR608', `The action "${action}" sets "${path}", but there is no shared state called "${sliceName}".`, where, fix));
    return undefined;
  }
  const found = follow(slice.shape, rest, path, `the shared state "${sliceName}"`);
  if (found.ok) return found.schema;
  out.push(error('IR608', `The action "${action}" sets "${path}", which is not in the shared state "${sliceName}".`, where, found.fix));
  return undefined;
}

const EDITS = ['$put', '$change', '$drop'];

/** A value in `sets` that names a list edit, well written or not. */
function listEdit(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || isBind(value)) return undefined;
  return Object.keys(value).some(key => EDITS.includes(key)) ? (value as Readonly<Record<string, unknown>>) : undefined;
}

/** IR362 and IR610: an edit of a list of groups with a `key`, each field of it held to the item's shape. */
function checkListEdit(definition: Definition, name: string, action: Action, edit: Readonly<Record<string, unknown>>, field: Schema | undefined, path: string, where: string, out: Problem[]): void {
  const refuse = (message: string): void => void out.push(error('IR362', `The action "${name}" ${message}.`, where, 'Write one of { "$put": { "key": ..., ... } }, { "$change": { "key": ..., ... } } or { "$drop": "<key>" }, on a list of groups that each have a "key" of words.'));
  const [verb = '', ...others] = Object.keys(edit);
  if (others.length > 0) return refuse(`writes more than one thing to "${path}" at once`);
  const item = field?.items;
  if (field !== undefined && (field.type !== 'array' || item?.type !== 'object' || ownValue(item.properties, 'key')?.type !== 'string')) return refuse(`edits "${path}", which is not a list of groups with a "key"`);
  const written = edit[verb];
  const hold = (value: unknown, wanted: Schema | undefined, at: string): void => {
    const here = `${where}.${verb}${at}`;
    const given = isBind(value) ? setShape(definition, name, action, value, here, out) : undefined;
    if (wanted === undefined) return;
    const issues = isBind(value) ? (given === undefined ? [] : provides(given, wanted)) : validate(value, wanted);
    if (issues.length > 0) out.push(error('IR610', `The action "${name}" edits "${path}" with a value that does not fit: ${plainIssues(issues)}.`, here, 'Give a value with the shape the items of the list are declared with.'));
  };
  if (verb === '$drop') return hold(written, { type: 'string' }, '');
  // A whole item handed to the action.
  if (isBind(written)) return hold(written, item, '');
  if (typeof written !== 'object' || written === null || Array.isArray(written)) return refuse(`gives "${verb}" something that is not an item`);
  const fields = Object.keys(written);
  if (item === undefined) return;
  const missing = (verb === '$put' ? ['key', ...(item.required ?? [])] : ['key']).find(one => !fields.includes(one));
  if (missing !== undefined) return refuse(`gives "${verb}" no "${missing}", which the item needs`);
  for (const [one, value] of Object.entries(written)) {
    const wanted = ownValue(item.properties, one) ?? item.values;
    if (wanted === undefined) refuse(`gives "${verb}" the field "${one}", which the items of "${path}" do not have`);
    else hold(value, wanted, `.${one}`);
  }
}

/** The shape of a bound value in `sets`: something the action was given, or something its call gave back. */
function setShape(definition: Definition, name: string, action: Action, bind: Bind, where: string, out: Problem[]): Schema | undefined {
  const path = bind.$bind;
  const [head = '', ...rest] = path.split('.');
  const refuse = (message: string, fix: string): undefined => {
    out.push(error('IR609', message, where, fix));
    return undefined;
  };
  if (isShaped(bind)) {
    return refuse(`The action "${name}" passes "${path}" through a ${bind.via !== undefined ? 'helper' : 'formatter'}, which "sets" cannot do.`, `Remove "${bind.via !== undefined ? 'via' : 'as'}" here. State holds values, not the words a page shows; hand the action the finished value as one of its args.`);
  }
  if (head === 'args') {
    if (action.takes === undefined) return refuse(`The action "${name}" sets state from "${path}", but the action takes nothing.`, `Add "takes" to the action, with "${rest[0] ?? 'the value'}" in it.`);
    const found = follow(action.takes, rest, path, `what the action "${name}" takes`);
    return found.ok ? found.schema : refuse(found.message, found.fix);
  }
  if (head === 'result') {
    if (action.call === undefined) return refuse(`The action "${name}" sets state from "${path}", but it makes no call, so there is no result.`, 'Add "call" to the action, or bind to "args." in its place.');
    const call = ownValue(definition.contract.calls, action.call);
    // A call that does not exist is reported as IR605.
    if (call === undefined) return undefined;
    const found = follow(call.returns, rest, path, `what the call "${action.call}" returns`);
    return found.ok ? found.schema : refuse(found.message, found.fix);
  }
  return refuse(`The action "${name}" sets state from "${path}", which starts with "${head}". That cannot be used here.`, 'Start the path with "args." for what the action was given, or "result." for what its call gave back.');
}

function checkSets(definition: Definition, out: Problem[]): void {
  for (const [name, action] of Object.entries(definition.contract.actions)) {
    checkEarlyEdits(definition, name, action, out);
    for (const [path, value] of Object.entries(action.sets ?? {})) {
      const where = `${fileOf(definition, 'actions', name)}: ${name}.sets.${path}`;
      const field = stateField(definition, name, path, where, out);
      const edit = listEdit(value);
      if (edit !== undefined) {
        checkListEdit(definition, name, action, edit, field, path, where, out);
        continue;
      }
      const given = isBind(value) ? setShape(definition, name, action, value, where, out) : undefined;
      if (field === undefined) continue;
      const issues = isBind(value) ? (given === undefined ? [] : provides(given, field)) : validate(value, field);
      if (issues.length === 0) continue;
      out.push(error('IR610', `The action "${name}" sets "${path}" to a value that does not fit: ${plainIssues(issues)}.`, where, `Set "${path}" to a value with the shape the state is declared with.`));
    }
  }
}

/** IR363: `before` and `failed` are list edits of an action with a call, read from what it was given (0211). */
function checkEarlyEdits(definition: Definition, name: string, action: Action, out: Problem[]): void {
  for (const part of ['before', 'failed'] as const) {
    for (const [path, value] of Object.entries(action[part] ?? {})) {
      const where = `${fileOf(definition, 'actions', name)}: ${name}.${part}.${path}`;
      const refuse = (message: string, fix: string): void => void out.push(error('IR363', `The action "${name}" ${message}.`, where, fix));
      if (action.call === undefined) refuse(`has "${part}" but makes no call, so there is nothing to be before or to fail`, `Write it under "sets", or add "call".`);
      const edit = listEdit(value);
      if (edit === undefined) refuse(`writes a plain value to "${path}" in "${part}", which would not be right once another press had been answered`, 'Edit one item of a list there, with "$put", "$change" or "$drop". A plain value goes in "sets".');
      else if (readsResult(edit)) refuse(`reads "result." in "${part}", where there is no answer`, 'Bind to "args." there.');
      else checkListEdit(definition, name, action, edit, stateField(definition, name, path, where, out), path, where, out);
    }
  }
}

/** Whether any bind in an edit reads what the call gave back. */
function readsResult(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  if (isBind(value)) return value.$bind === 'result' || value.$bind.startsWith('result.');
  return Object.values(value).some(readsResult);
}

/** If the backend drops or renames a field a screen uses, this names the screen. */
function checkPageAgainstBackend(definition: Definition, page: PageCard, out: Problem[]): void {
  walkCard(definition, page, ({ node, where, scope }) => {
    const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
    if (used === undefined) return;
    for (const [prop, value] of Object.entries(node.props ?? {})) {
      const wanted = ownValue(used.props?.properties, prop);
      // A value passed through a helper is the helper's own answer, not the backend's data.
      if (wanted === undefined || !isBind(value) || isShaped(value) || !value.$bind.startsWith('data.') || Object.hasOwn(scope.loops, 'data')) continue;
      const [, dataName = '', ...rest] = value.$bind.split('.');
      // A map's answer is its own shape, not the backend's.
      const callName = ownValue(page.data, dataName)?.map === undefined ? ownValue(page.data, dataName)?.call : undefined;
      const backend = callName === undefined ? undefined : backendFor(definition, callName);
      const given = schemaAt(backend?.returns, rest);
      if (callName === undefined || given === undefined || unsaid(backend?.returns)) continue;
      const issues = provides(given, wanted);
      if (issues.length === 0) continue;
      out.push(
        error(
          'IR607',
          `"${page.name}" shows "${used.name}" with data from the call "${callName}", but the backend no longer gives what "${used.name}" needs: ${plainIssues(issues)}.`,
          `${where}.props.${prop}`,
          `"${page.name}" will break. Agree the change with the backend, then update the call "${callName}" and "${used.name}" together.`,
        ),
      );
    }
  });
}
