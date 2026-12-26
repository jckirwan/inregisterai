import { PAGE_NEEDS, PROVIDER_EXPORTS, addressFields, isAllowedHeader, isRead, PROVIDER_FIELDS, PROVIDER_OPTIONAL_EXPORTS, SESSION_SOURCES, isPage, ownValue } from '@inregister/definition';
import type { Api, Call, Definition, PageCard } from '@inregister/definition';
import type { Trace } from './address-flow.ts';
import { error, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestIn } from './lookup.ts';
import { allCards } from './walk.ts';

/**
 * The signed-in visitor and the gateway (record 0060). Part of the contract area.
 *
 * IR640 an API's `session` is not an object, names a source the product does not have, or has a field it may not
 * IR641 a token is typed into the definition (a session token that is not a secret's name, or a value that reads as a token)
 * IR642 a `site-token` API names no secret for its token, or another source names a token or a provider it does not use
 * IR643 a `provider` API names no provider, or one that `providers/` does not have
 * IR644 a page's `needs` is not something a page may need
 * IR645 a page needs a signed-in visitor, and `inregister.json` names no sign-in step
 * IR646 the sign-in step names no page, or names a page that itself needs a signed-in visitor
 * IR647 a page that needs a signed-in visitor reads a call with no session source, which anyone could call directly
 * IR648 a page that does not need a signed-in visitor reads the visitor's own data (a warning: it fails when no one is signed in)
 * IR649 a provider's card or code is not the fixed shape: its fields, its one `server` target, and its three exports
 * IR650 an owner, a slice or a provider takes the name `visitor`, which the product keeps for the signed-in visitor
 * IR651 a `visitor` mark on a call or a slice is not true or false
 * IR652 a page needs a signed-in visitor, and no API has a visitor's session, so nothing can tell who is signed in
 * IR655 a session puts its token in a header that is not on the allowlist (headers of APIs and calls: contract.ts)
 * IR656 a call to a site-token API does more than read: anyone who can reach the gateway could make it with the site's token
 * IR670 a slice that is not marked `visitor` would outlive their sign-out with something of theirs in it: a visitor's value,
 *       words typed on a signed-in page or for their call, or a marked slice kept inside it (0092)
 * IR671 something is marked `visitor` and no API has a visitor's session, so no one ever signs out and nothing is cleared
 */
/** One empty record, so an absent part is read once however often it is asked about. */
const NONE: Readonly<Record<string, never>> = {};

export function checkSession(definition: Definition, out: Problem[], trace: () => Trace): void {
  const apis = definition.contract.apis ?? {};
  for (const [name, api] of Object.entries(apis)) checkApiSession(definition, name, api, out);
  checkTypedTokens(definition, out);
  checkProviders(definition, out);
  checkMarks(definition, out);
  checkPages(definition, out);
  checkSiteTokenReads(definition, out);
  checkVisitorValues(definition, out, trace);
}

/** The slices the pages' visitor calls are asked with. */
function askedOfTheirs(definition: Definition): ReadonlySet<string> {
  const found = new Set<string>();
  // The longest name first, so a slice named inside another is found before it.
  const names = Object.keys(definition.contract.state).sort((a, b) => b.length - a.length);
  const read = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const bound = (value as { $bind?: unknown }).$bind;
    if (typeof bound !== 'string') return void Object.values(value).forEach(read);
    const name = names.find(one => bound === `state.${one}` || bound.startsWith(`state.${one}.`));
    if (name !== undefined) found.add(name);
  };
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    for (const item of Object.values(card.data ?? {})) if (isVisitorCall(definition, ownValue(definition.contract.calls, item.call))) read(item.input);
  }
  return found;
}

/** How a list of the visitor's own is written, said wherever one slice for the whole list is refused. */
export const SPLIT_A_PRIVATE_LIST = 'For a list of the signed-in visitor\'s own, use two slices: page, size, sort and direction, which are pressed, in an unmarked slice with "address"; what is typed, such as search words, in a slice with "visitor": true and no "address"; and answer "past" with "page": 1, not the event\'s number.';

/**
 * The mark is what the page goes by: a marked slice is kept for one visitor, emptied when they leave and never put in an
 * address. So every slice a visitor's value can reach carries it, however the value travels there (0092).
 */
function checkVisitorValues(definition: Definition, out: Problem[], traced: () => Trace): void {
  const slices = definition.contract.state;
  const marks = Object.values(slices).some(slice => slice.visitor === true) || Object.values(definition.contract.calls).some(call => call.visitor === true);
  const sessions = Object.values(definition.contract.apis ?? {}).some(api => VISITOR_SOURCES.includes(api.session?.source ?? 'none'));
  if (!marks && !sessions) return;
  if (!sessions) {
    out.push(error('IR671', 'Something is marked "visitor", and no API takes a visitor\'s session. No one can sign out, so what is marked is never cleared.', 'contract/apis.json', 'Give the API that knows the visitor "session": { "source": "visitor-session" }, or "provider" with a registered adapter, or take the "visitor" marks out.'));
  }
  const trace = traced();
  const asked = askedOfTheirs(definition);
  const fileOf = (name: string): string => Object.values(definition.owners).find(owner => name in owner.slices)?.file ?? 'contract/state.json';
  for (const [name, slice] of Object.entries(slices)) {
    const file = fileOf(name);
    const fix = `Add "visitor": true to "${name}" in ${file}.`;
    if (slice.visitor === true) {
      // A kept or shared slice is written whole, what is named inside it included, and only a marked one is emptied at sign-out.
      const around = Object.keys(slices).find(other => name.startsWith(`${other}.`) && slices[other]?.visitor !== true && (slices[other]?.keep === 'tab' || slices[other]?.keep === 'browser' || slices[other]?.shareAcrossTabs === true));
      if (around !== undefined) out.push(error('IR670', `The shared state "${name}" is named inside "${around}", which is kept in the browser or shared with other tabs and is not marked, so theirs would go with it.`, `${file}: ${name}`, `Give "${name}" a name that is not inside "${around}".`));
      continue;
    }
    const found = trace(name);
    // Where it reaches a field kept in the address, IR661 says so already, and a mark would only move the refusal.
    if (addressFields(slice.address).some(field => trace(`${name}.${field.field}`).has('visitor'))) continue;
    const from = found.get('visitor');
    const split = slice.address === undefined ? fix : `${fix.replace(/\.$/, '')}, only if it has no "address". ${SPLIT_A_PRIVATE_LIST}`;
    if (from !== undefined) {
      out.push(error('IR670', `The shared state "${name}" can be given a visitor's value (${from.why}), and is not marked as theirs. It would stay after they sign out, and be there for the next person.`, from.at ?? `${file}: ${name}`, split));
    } else if (found.has('private') || (found.has('typed') && asked.has(name))) {
      out.push(error('IR670', `The shared state "${name}" takes words typed ${found.has('private') ? 'on a page that needs a signed-in visitor' : 'for a call of the visitor\'s own'}, and is not marked as theirs. What one person typed would be there for the next.`, `${file}: ${name}`, split));
    }
  }
}

/**
 * A site token is the site's, not a visitor's: whoever can reach the gateway can make a call with it. So a call to a
 * site-token API only reads (0060).
 */
function checkSiteTokenReads(definition: Definition, out: Problem[]): void {
  const apis = definition.contract.apis ?? {};
  for (const [name, call] of Object.entries(definition.contract.calls)) {
    const api = call.backend.api === undefined ? undefined : ownValue(apis, call.backend.api);
    if (api?.session?.source !== 'site-token' || isRead(call)) continue;
    const named = call.backend.method === undefined;
    out.push(error('IR656', `The call "${name}" ${named ? 'write' : call.backend.method}s to "${call.backend.api ?? ''}", which takes the site's own token. Anyone who can reach the gateway could make it.`, `contract/calls.json: ${name}.backend.${named ? 'reads' : 'method'}`, 'Make it a GET that only reads, or send writes to an API whose session is the visitor\'s ("visitor-session" or "provider").'));
  }
}

/** The session sources whose token belongs to one visitor. */
const VISITOR_SOURCES: readonly string[] = ['visitor-session', 'provider'];
/** The session sources a gateway adds the token for. */
const GATEWAY_SOURCES: readonly string[] = ['site-token', 'visitor-session', 'provider'];
const SESSION_FIELDS = ['source', 'token', 'provider', 'header', 'prefix'];

/** The session source of the API a call goes to. A call to the app's own backend, or an API with none, is `none`. */
export function sourceOf(definition: Definition, call: Call | undefined): string {
  const api = call?.backend.api === undefined ? undefined : ownValue(definition.contract.apis, call.backend.api);
  const source = api?.session?.source;
  return typeof source === 'string' ? source : 'none';
}

/** Is this call's answer the visitor's own: marked so, or to an API with a visitor's session. */
export function isVisitorCall(definition: Definition, call: Call | undefined): boolean {
  return call?.visitor === true || VISITOR_SOURCES.includes(sourceOf(definition, call));
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkApiSession(definition: Definition, name: string, api: Api, out: Problem[]): void {
  const where = `contract/apis.json: ${name}.session`;
  const session: unknown = api.session;
  if (session === undefined) return;
  if (!isRecord(session)) {
    out.push(error('IR640', `The session of the API "${name}" is not an object.`, where, `Write "session": { "source": "site-token", "token": { "$secret": "${name}.token" } }, or leave it out for a public API.`));
    return;
  }
  const source = session['source'];
  if (typeof source !== 'string' || !(SESSION_SOURCES as readonly string[]).includes(source)) {
    out.push(error('IR640', `The API "${name}" names the session source ${JSON.stringify(source)}, which the product does not have.`, `${where}.source`, `Use one of ${quoteList(SESSION_SOURCES)}.`));
    return;
  }
  for (const field of Object.keys(session).filter(field => !SESSION_FIELDS.includes(field))) {
    out.push(error('IR640', `The session of the API "${name}" has "${field}", which a session may not have.`, `${where}.${field}`, `A session has only ${quoteList(SESSION_FIELDS)}.`));
  }
  if (typeof session['header'] === 'string' && /^[A-Za-z0-9-]+$/.test(session['header']) && !isAllowedHeader(session['header'])) {
    out.push(error('IR655', `The session of the API "${name}" puts its token in "${session['header']}", which is not a header a call may send.`, `${where}.header`, 'Use "Authorization", or a header of the API\'s own such as "X-Api-Key", or leave "header" out.'));
  }
  for (const field of ['header', 'prefix'] as const) {
    const value = session[field];
    if (value !== undefined && (typeof value !== 'string' || (field === 'header' && !/^[A-Za-z0-9-]+$/.test(value)))) {
      out.push(error('IR640', `The session "${field}" of the API "${name}" is not ${field === 'header' ? 'a header name' : 'text'}.`, `${where}.${field}`, field === 'header' ? 'Use letters, digits and hyphens, such as "Authorization".' : 'Write the text before the token, such as "Bearer ".'));
    }
  }
  const token = session['token'];
  if (token !== undefined) {
    const secret = isRecord(token) && Object.keys(token).length === 1 && typeof token['$secret'] === 'string' && /^[A-Za-z][A-Za-z0-9._-]*$/.test(token['$secret']);
    if (typeof token === 'string' || (isRecord(token) && '$setting' in token)) {
      out.push(error('IR641', `The token of the API "${name}" is typed into the definition, where everyone who reads it can see it.`, `${where}.token`, `Name a secret the gateway holds instead: "token": { "$secret": "${name}.token" }.`));
    } else if (!secret) {
      out.push(error('IR642', `The token of the API "${name}" is not the name of a secret.`, `${where}.token`, `Write "token": { "$secret": "${name}.token" }.`));
    }
    if (source !== 'site-token') out.push(error('IR642', `The API "${name}" names a token, but its source is "${source}", which does not use one.`, `${where}.token`, `Take "token" out, or make the source "site-token".`));
  } else if (source === 'site-token') {
    out.push(error('IR642', `The API "${name}" holds one token for the whole site, but does not say which secret it is.`, where, `Add "token": { "$secret": "${name}.token" }, and give that secret to the gateway, never to the page.`));
  }
  const provider = session['provider'];
  if (source === 'provider') {
    const known = Object.keys(definition.providers ?? {});
    if (typeof provider !== 'string' || provider === '') {
      out.push(error('IR643', `The API "${name}" takes the visitor's session from a provider, but does not name one.`, where, known.length > 0 ? `Add "provider" with one of ${quoteList(known)}.` : 'Add "provider" with the name of a sign-in adapter, and register its card in providers/.'));
    } else if (!known.includes(provider)) {
      const close = closestIn(definition, provider, definition.providers ?? NONE);
      out.push(error('IR643', `The API "${name}" names the provider "${provider}", which providers/ does not have.`, `${where}.provider`, close.length > 0 ? `Use a provider that exists. The closest are ${quoteList(close)}.` : `Register the adapter's card as providers/${provider}.json, through the door, signed in as the registry's owner.`));
    }
  } else if (provider !== undefined) {
    out.push(error('IR642', `The API "${name}" names a provider, but its source is "${source}".`, `${where}.provider`, 'Take "provider" out, or make the source "provider".'));
  }
}

/** Does this text read as a token: a signed web token, a bearer value, a known key prefix, or a long run of key letters? */
export function looksLikeToken(text: string): boolean {
  const value = text.trim();
  if (/^eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]*$/.test(value)) return true;
  if (/^(bearer|basic|token)\s+\S{8,}$/i.test(value)) return true;
  if (/^(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}$/.test(value) || /^gh[pousr]_[A-Za-z0-9]{20,}$/.test(value) || /^xox[abprs]-[A-Za-z0-9-]{10,}$/.test(value)) return true;
  return /^[A-Za-z0-9_-]{32,}$/.test(value) && /[0-9]/.test(value) && /[A-Za-z]/.test(value);
}

/** Every text in a value, with the path to it. */
function texts(value: unknown, path: string, found: [string, string][]): void {
  if (typeof value === 'string') found.push([path, value]);
  else if (Array.isArray(value)) value.forEach((item, index) => texts(item, `${path}[${index}]`, found));
  else if (isRecord(value)) for (const [key, inner] of Object.entries(value)) texts(inner, path === '' ? key : `${path}.${key}`, found);
}

/** A token never goes in the definition: not as a value a call fixes, a page's input, a slice's start or anywhere in an API. */
function checkTypedTokens(definition: Definition, out: Problem[]): void {
  const found: [string, string][] = [];
  for (const [name, api] of Object.entries(definition.contract.apis ?? {})) texts({ ...api, headers: undefined, session: api.session === undefined ? undefined : { ...api.session, token: undefined } }, `contract/apis.json: ${name}`, found);
  for (const [name, call] of Object.entries(definition.contract.calls)) texts(call.fixed, `contract/calls.json: ${name}.fixed`, found);
  for (const [name, slice] of Object.entries(definition.contract.state)) texts(slice.initial, `state: ${name}.initial`, found);
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    for (const [dataName, item] of Object.entries(card.data ?? {})) texts(item.input, `${card.file}: data.${dataName}.input`, found);
  }
  for (const [where, text] of found) {
    if (!looksLikeToken(text)) continue;
    out.push(error('IR641', 'A value in the definition reads as a token. Everyone who reads the definition, the registry or the snapshot could see it.', where, 'Take it out. Name a secret instead, { "$secret": "<name>" }, in an API\'s session or header, and give its value to the gateway on the server.'));
  }
}

/** A provider's card and code have the fixed shape the gateway calls: three exports, one `server` target, nothing else. */
function checkProviders(definition: Definition, out: Problem[]): void {
  for (const [name, card] of Object.entries(definition.providers ?? {})) {
    const where = card.file;
    if (typeof card.purpose !== 'string' || card.purpose.trim() === '') out.push(error('IR649', `The provider "${name}" does not say what it is for.`, `${where}: purpose`, 'Add "purpose": one plain sentence, such as "Signs a visitor in with the company\'s identity provider."'));
    for (const field of card.extra) out.push(error('IR649', `The provider "${name}" has "${field}", which a provider's card may not have.`, `${where}: ${field}`, `A provider's card has only ${quoteList(PROVIDER_FIELDS)}.`));
    const targets: unknown = card.targets;
    const entries = isRecord(targets) ? Object.entries(targets) : [];
    if (!isRecord(targets) || entries.length !== 1 || entries[0]?.[0] !== 'server') {
      out.push(error('IR649', `The provider "${name}" must name its code on the "server" target only. It runs in the gateway, never in a page.`, `${where}: targets`, `Write "targets": { "server": "${name}.ts" }.`));
      continue;
    }
    const path = entries[0]?.[1];
    if (typeof path !== 'string' || path === '' || path.startsWith('/') || path.split(/[\\/]/).includes('..')) {
      out.push(error('IR649', `The provider "${name}" names its code as ${JSON.stringify(path)}, which is not a file beside its card.`, `${where}: targets.server`, `Give a path relative to the card with no "..", such as "${name}.ts".`));
      continue;
    }
    const source = ownValue(definition.providerSources, name)?.['server'];
    if (source === undefined) {
      out.push(error('IR649', `The provider "${name}" names its code as "${path}", and there is no such file.`, `${where}: targets.server`, `Put the adapter's code in "${path}", beside the card or in a folder named in "registerFrom".`));
      continue;
    }
    const exported = exportsOf(source);
    const missing = PROVIDER_EXPORTS.filter(fn => !exported.includes(fn));
    const extra = exported.filter(fn => !([...PROVIDER_EXPORTS, ...PROVIDER_OPTIONAL_EXPORTS] as readonly string[]).includes(fn));
    if (missing.length > 0) out.push(error('IR649', `The code of the provider "${name}" does not export ${quoteList(missing)}.`, `${where}: targets.server`, `Export the three functions the gateway calls: ${quoteList(PROVIDER_EXPORTS)}. Each takes the session text and answers a promise.`));
    if (extra.length > 0) out.push(error('IR649', `The code of the provider "${name}" exports ${quoteList(extra)}, which the fixed shape does not have.`, `${where}: targets.server`, `Export only ${quoteList(PROVIDER_EXPORTS)}, plus "subject" (whose a session is) or "justRenewed" (was it just replaced) if the adapter can say. Keep anything else inside the file.`));
  }
}

/** The names a module exports, read from its text: functions, constants and `export { a, b as c }`. A default export is `default`. */
export function exportsOf(source: string): string[] {
  const names = new Set<string>();
  for (const match of source.matchAll(/export\s+(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/g)) if (match[1] !== undefined) names.add(match[1]);
  for (const match of source.matchAll(/export\s+(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) if (match[1] !== undefined) names.add(match[1]);
  for (const match of source.matchAll(/export\s+default\b/g)) if (match[0] !== undefined) names.add('default');
  for (const match of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of (match[1] ?? '').split(',')) {
      const named = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (named !== undefined && named !== '' && !named.startsWith('type ')) names.add(named);
    }
  }
  return [...names];
}

/** `visitor` marks are yes or no, and the name `visitor` is the product's own. */
function checkMarks(definition: Definition, out: Problem[]): void {
  for (const [name, call] of Object.entries(definition.contract.calls)) {
    const mark: unknown = call.visitor;
    if (mark !== undefined && typeof mark !== 'boolean') out.push(error('IR651', `The call "${name}" has a "visitor" mark that is not true or false.`, `contract/calls.json: ${name}.visitor`, 'Write "visitor": true when the answer is the signed-in visitor\'s own, so sign-out clears it.'));
  }
  for (const [name, card] of Object.entries(definition.providers ?? {})) {
    if (name === 'visitor') out.push(error('IR650', 'A provider is named "visitor", which is the name the site\'s own adapter has in a session cookie.', card.file, 'Give the provider another name, such as "company-id", so a session goes to the adapter that issued it.'));
  }
  for (const owner of Object.values(definition.owners)) {
    if (owner.name === 'visitor') out.push(error('IR650', 'An owner is named "visitor", which the product keeps for the signed-in visitor.', owner.file, 'Give the owner another name, such as "account". The contract layer reads the visitor as state.visitor.'));
    for (const [name, slice] of Object.entries(owner.slices)) {
      if (name === 'visitor' && owner.name !== 'visitor') out.push(error('IR650', 'A slice is named "visitor", which the product keeps for the signed-in visitor.', `${owner.file}: ${name}`, 'Give the slice another name, such as "account". The contract layer reads the visitor as state.visitor.'));
      const mark: unknown = slice.visitor;
      if (mark !== undefined && typeof mark !== 'boolean') out.push(error('IR651', `The slice "${name}" has a "visitor" mark that is not true or false.`, `${owner.file}: ${name}.visitor`, 'Write "visitor": true when the value is the signed-in visitor\'s own, so sign-out clears it.'));
    }
  }
}

function checkPages(definition: Definition, out: Problem[]): void {
  const pages = allCards(definition).filter((card): card is PageCard => isPage(card));
  const needing = pages.filter(page => page.needs !== undefined);
  for (const page of needing) {
    if (!(PAGE_NEEDS as readonly unknown[]).includes(page.needs)) out.push(error('IR644', `The page "${page.name}" needs ${JSON.stringify(page.needs)}, which a page cannot need.`, `${page.file}: needs`, `Use "needs": "signed-in", or take "needs" out.`));
  }
  const signedIn = pages.filter(page => page.needs === 'signed-in');
  const signIn = definition.manifest.signIn;
  const pageNames = pages.map(page => page.name);
  if (signIn !== undefined) {
    const step = pages.find(page => page.name === signIn);
    if (typeof signIn !== 'string' || step === undefined) {
      const close = typeof signIn === 'string' ? closestIn(definition, signIn, pageNames) : [];
      out.push(error('IR646', `The sign-in step is ${JSON.stringify(signIn)}, which is not a page.`, 'inregister.json: signIn', close.length > 0 ? `Name a page that exists. The closest are ${quoteList(close)}.` : 'Name the page that signs a visitor in, such as "sign-in", and register it.'));
    } else if (step.needs === 'signed-in') {
      out.push(error('IR646', `The sign-in step "${signIn}" itself needs a signed-in visitor, so no one could ever reach it.`, `${step.file}: needs`, `Take "needs" out of "${signIn}".`));
    }
  }
  if (signedIn.length > 0 && signIn === undefined) {
    out.push(error('IR645', `The page "${signedIn[0]?.name ?? ''}" needs a signed-in visitor, but inregister.json names no sign-in step to show in its place.`, 'inregister.json', 'Add "signIn": "<page>", naming the page that signs a visitor in.'));
  }
  if (signedIn.length > 0 && !Object.values(definition.contract.apis ?? {}).some(api => VISITOR_SOURCES.includes(api.session?.source ?? 'none'))) {
    out.push(error('IR652', `The page "${signedIn[0]?.name ?? ''}" needs a signed-in visitor, but no API takes a visitor's session, so nothing can tell who is signed in.`, 'contract/apis.json', 'Give the API that knows the visitor "session": { "source": "visitor-session" }, or "provider" with a registered adapter.'));
  }
  const calls = definition.contract.calls;
  for (const page of pages) {
    for (const [dataName, item] of Object.entries(page.data ?? {})) {
      const call = Object.hasOwn(calls, item.call) ? calls[item.call] : undefined;
      if (call === undefined) continue;
      const where = `${page.file}: data.${dataName}`;
      if (page.needs === 'signed-in' && !GATEWAY_SOURCES.includes(sourceOf(definition, call))) {
        out.push(
          error(
            'IR647',
            `The page "${page.name}" needs a signed-in visitor, but its "${dataName}" data comes from "${item.call}", which goes straight to ${call.backend.api === undefined ? 'the app\'s own backend' : `the public API "${call.backend.api}"`}. Anyone could call it without signing in.`,
            where,
            'Send it through the gateway: declare the API in contract/apis.json with a session source ("visitor-session", "provider" or "site-token"), and point the call at it.',
          ),
        );
      }
      if (page.needs !== 'signed-in' && isVisitorCall(definition, call)) {
        out.push(warning('IR648', `The page "${page.name}" reads the visitor's own data from "${item.call}", but does not need a signed-in visitor. It fails for anyone who is not signed in.`, where, `Add "needs": "signed-in" to "${page.name}", or read a call that is not the visitor's.`));
      }
    }
  }
}
