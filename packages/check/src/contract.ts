import { STATE_KEEPS, isBind, isPage, provides, schemaAt, validate } from '@inregister/definition';
import type { Action, Bind, Definition, PageCard, Schema } from '@inregister/definition';
import { error, plainIssues, quoteList } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestNames } from './suggest.ts';
import { allCards, follow, walkCard } from './walk.ts';

/**
 * Contract.
 *
 * IR601 a call names a backend method and path the backend does not have
 * IR602 the backend does not return what the frontend says the call returns
 * IR603 the call does not send what the backend says it takes
 * IR604 a page's data names a call that does not exist
 * IR605 an action names a call that does not exist
 * IR606 a page hands a block the result of a call, and the call does not give what the block expects (raised in structure.ts)
 * IR607 a page hands a block the result of a call, and the backend no longer gives what the block expects
 * IR608 an action sets shared state that does not exist
 * IR609 a value an action sets is bound to something that is not there (`args.` not in what it takes, `result.` not in what its call returns)
 * IR610 a value an action sets does not fit the shape of the state
 * IR611 a slice of shared state asks to be kept or shared in a way no target knows
 * IR612 a name in shared state, a slice or one of its fields, is not a plain identifier (a letter, then letters and digits)
 * IR613 a call's path has a {blank} that what the call takes does not name
 */
export function checkContract(definition: Definition): Problem[] {
  const out: Problem[] = [];
  checkCalls(definition, out);
  checkNames(definition, out);
  checkSets(definition, out);
  checkSlices(definition, out);
  for (const card of allCards(definition)) {
    if (isPage(card)) checkPageAgainstBackend(definition, card, out);
  }
  return out;
}

/** A name in shared state must be a plain identifier, so that a slice `a` with a field `b` can never be confused with a slice `a.b`. */
const PLAIN_NAME = /^[A-Za-z][A-Za-z0-9]*$/;
const NAME_FIX = 'Rename it with letters and digits only, starting with a letter, such as "stepTwo".';

/** How each slice of shared state is kept and shared must be something every target knows how to do. */
function checkSlices(definition: Definition, out: Problem[]): void {
  for (const [name, slice] of Object.entries(definition.contract.state)) {
    const where = `contract/state.json: ${name}`;
    if (!PLAIN_NAME.test(name)) {
      out.push(error('IR612', `The shared state name ${JSON.stringify(name)} is not a plain name.`, where, NAME_FIX));
    }
    for (const field of Object.keys(slice.shape.properties ?? {})) {
      if (!PLAIN_NAME.test(field)) out.push(error('IR612', `The field name ${JSON.stringify(field)} in the shared state "${name}" is not a plain name.`, `${where}.${field}`, NAME_FIX));
    }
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
  const call = definition.contract.calls[callName];
  if (call === undefined) return undefined;
  return definition.contract.backend.paths[call.backend.path]?.[call.backend.method.toLowerCase()];
}

function pagesUsing(definition: Definition, callName: string): string[] {
  return allCards(definition)
    .filter(isPage)
    .filter(page => Object.values(page.data ?? {}).some(item => item.call === callName))
    .map(page => page.name);
}

function affected(definition: Definition, callName: string): string {
  const pages = pagesUsing(definition, callName);
  if (pages.length === 0) return '';
  return ` ${quoteList(pages)} ${pages.length === 1 ? 'depends' : 'depend'} on this call.`;
}

function checkCalls(definition: Definition, out: Problem[]): void {
  for (const [name, call] of Object.entries(definition.contract.calls)) {
    const where = `contract/calls.json: ${name}`;
    const backend = backendFor(definition, name);
    const address = `${call.backend.method} ${call.backend.path}`;
    for (const blank of call.backend.path.matchAll(/\{([^}]*)\}/g)) {
      const field = blank[1] ?? '';
      const named = call.takes?.properties?.[field];
      if (named === undefined || !(call.takes?.required ?? []).includes(field)) {
        out.push(
          error(
            'IR613',
            `The call "${name}" goes to ${call.backend.path}, but what it takes has no required "${field}" to fill the blank {${field}}.`,
            where,
            `Add "${field}" to what "${name}" takes, as a required string or number. The client puts it in the path.`,
          ),
        );
      }
    }
    if (backend === undefined) {
      out.push(error('IR601', `The call "${name}" goes to ${address}, which the backend does not have.${affected(definition, name)}`, where, 'Check the method and path against contract/backend.json.'));
      continue;
    }
    const returned = provides(backend.returns, call.returns);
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

function missingCallFix(definition: Definition, wanted: string): string {
  const close = closestNames(wanted, Object.keys(definition.contract.calls));
  return close.length > 0 ? `Use a call that exists. The closest are ${quoteList(close)}.` : 'Add the call to contract/calls.json first.';
}

function checkNames(definition: Definition, out: Problem[]): void {
  const calls = definition.contract.calls;
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    for (const [name, item] of Object.entries(card.data ?? {})) {
      if (calls[item.call] !== undefined) continue;
      out.push(error('IR604', `"${card.name}" gets its "${name}" data from a call named "${item.call}", which does not exist.`, `${card.file}: data.${name}`, missingCallFix(definition, item.call)));
    }
  }
  for (const [name, action] of Object.entries(definition.contract.actions)) {
    if (action.call === undefined || calls[action.call] !== undefined) continue;
    out.push(error('IR605', `The action "${name}" is carried out by a call named "${action.call}", which does not exist.`, `contract/actions.json: ${name}`, missingCallFix(definition, action.call)));
  }
}

/** The shape of the state field an action sets, when the path is good and the shape is known. */
function stateField(definition: Definition, action: string, path: string, where: string, out: Problem[]): Schema | undefined {
  const slices = definition.contract.state;
  const [sliceName = '', ...rest] = path.split('.');
  const slice = slices[sliceName];
  if (slice === undefined) {
    const close = closestNames(sliceName, Object.keys(slices));
    const fix = close.length > 0 ? `Use shared state that exists. The closest are ${quoteList(close)}.` : 'Add the state to contract/state.json first.';
    out.push(error('IR608', `The action "${action}" sets "${path}", but there is no shared state called "${sliceName}".`, where, fix));
    return undefined;
  }
  const found = follow(slice.shape, rest, path, `the shared state "${sliceName}"`);
  if (found.ok) return found.schema;
  out.push(error('IR608', `The action "${action}" sets "${path}", which is not in the shared state "${sliceName}".`, where, found.fix));
  return undefined;
}

/** The shape of a bound value in `sets`: something the action was given, or something its call gave back. */
function setShape(definition: Definition, name: string, action: Action, bind: Bind, where: string, out: Problem[]): Schema | undefined {
  const path = bind.$bind;
  const [head = '', ...rest] = path.split('.');
  const refuse = (message: string, fix: string): undefined => {
    out.push(error('IR609', message, where, fix));
    return undefined;
  };
  if (bind.via !== undefined) {
    return refuse(`The action "${name}" passes "${path}" through a helper, which "sets" cannot do.`, 'Remove "via" here. Hand the action the finished value as one of its args.');
  }
  if (head === 'args') {
    if (action.takes === undefined) return refuse(`The action "${name}" sets state from "${path}", but the action takes nothing.`, `Add "takes" to the action, with "${rest[0] ?? 'the value'}" in it.`);
    const found = follow(action.takes, rest, path, `what the action "${name}" takes`);
    return found.ok ? found.schema : refuse(found.message, found.fix);
  }
  if (head === 'result') {
    if (action.call === undefined) return refuse(`The action "${name}" sets state from "${path}", but it makes no call, so there is no result.`, 'Add "call" to the action, or bind to "args." in its place.');
    const call = definition.contract.calls[action.call];
    // A call that does not exist is reported as IR605.
    if (call === undefined) return undefined;
    const found = follow(call.returns, rest, path, `what the call "${action.call}" returns`);
    return found.ok ? found.schema : refuse(found.message, found.fix);
  }
  return refuse(`The action "${name}" sets state from "${path}", which starts with "${head}". That cannot be used here.`, 'Start the path with "args." for what the action was given, or "result." for what its call gave back.');
}

function checkSets(definition: Definition, out: Problem[]): void {
  for (const [name, action] of Object.entries(definition.contract.actions)) {
    for (const [path, value] of Object.entries(action.sets ?? {})) {
      const where = `contract/actions.json: ${name}.sets.${path}`;
      const field = stateField(definition, name, path, where, out);
      const given = isBind(value) ? setShape(definition, name, action, value, where, out) : undefined;
      if (field === undefined) continue;
      const issues = isBind(value) ? (given === undefined ? [] : provides(given, field)) : validate(value, field);
      if (issues.length === 0) continue;
      out.push(error('IR610', `The action "${name}" sets "${path}" to a value that does not fit: ${plainIssues(issues)}.`, where, `Set "${path}" to a value with the shape contract/state.json gives it.`));
    }
  }
}

/** If the backend drops or renames a field a screen uses, this names the screen. */
function checkPageAgainstBackend(definition: Definition, page: PageCard, out: Problem[]): void {
  walkCard(definition, page, ({ node, where }) => {
    const used = node.use === undefined ? undefined : definition.entries[node.use];
    if (used === undefined) return;
    for (const [prop, value] of Object.entries(node.props ?? {})) {
      const wanted = used.props?.properties?.[prop];
      // A value passed through a helper is the helper's own answer, not the backend's data.
      if (wanted === undefined || !isBind(value) || value.via !== undefined || !value.$bind.startsWith('data.')) continue;
      const [, dataName = '', ...rest] = value.$bind.split('.');
      const callName = page.data?.[dataName]?.call;
      const backend = callName === undefined ? undefined : backendFor(definition, callName);
      const given = schemaAt(backend?.returns, rest);
      if (callName === undefined || given === undefined) continue;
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
