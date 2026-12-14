/**
 * The codemod for record 0056: a composed window is opened by its handle, not by an `open` setting.
 *
 * A composition whose root is one overlay, such as the dialog, the drawer or a confirm window, is on the overlay stack. The stack
 * alone says whether it is open, so such a window takes no `open` setting and raises no `close`. A use written the old way,
 *
 *   { "dialog": { "open": "@state.atoms.dialogOpen", "on close": "atoms.closeDialog", ... } }
 *   { "button": { "on press": "atoms.openDialog" } }
 *
 * becomes
 *
 *   { "dialog": { "handle": "dialog", ... } }
 *   { "button": { "on press": { "open": "dialog" } } }
 *
 * - The window keeps its handle, or is given one from the value's name (`dialogOpen` gives `dialog`), unique in its file.
 * - Every step in the same file that runs an action setting the value to `true` becomes `{ "open": <handle> }`, and one setting it to
 *   `false` becomes `{ "close": <handle> }`. An action that sets other values too stays, with the open or close step after it, and
 *   stops setting the value.
 * - Once nothing reads the value or sets it, it leaves its slice, and an action that set nothing else leaves the state file.
 *
 * It works on the files as written, in the shorthand, and never guesses: an `open` that is not one shared value, or a value two
 * windows share, is left alone with the reason. It reads and writes JSON only.
 */

/** One file of a definition, by its path relative to the definition, as parsed JSON. */
export type JsonFiles = Map<string, unknown>;

/** What the codemod did, and what it left alone and why. */
export interface OpenByHandleResult {
  /** The files it changed, with their new contents. */
  readonly changed: JsonFiles;
  /** One line for each window moved: the file, the window and its handle. */
  readonly moved: readonly string[];
  /** One line for each use it left alone, with the reason. */
  readonly left: readonly string[];
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The names of the compositions whose root is exactly one overlay: each is a window on the stack. */
export function windowsIn(files: JsonFiles): Set<string> {
  const names = new Set<string>(['overlay']);
  for (const content of files.values()) {
    if (!isObject(content) || typeof content['name'] !== 'string' || !Array.isArray(content['composition'])) continue;
    const roots = content['composition'] as unknown[];
    const root = roots.length === 1 && isObject(roots[0]) ? roots[0] : undefined;
    if (root !== undefined && (Object.hasOwn(root, 'overlay') || root['use'] === 'overlay')) names.add(content['name']);
  }
  return names;
}

/** Every node in a tree written in the shorthand: a one-key object whose value is the node's body. */
function eachBody(tree: unknown, visit: (use: string, body: Json) => void): void {
  if (Array.isArray(tree)) for (const one of tree) eachBody(one, visit);
  else if (isObject(tree)) {
    const keys = Object.keys(tree);
    const only = keys.length === 1 ? keys[0] : undefined;
    if (only !== undefined && isObject(tree[only])) visit(only, tree[only] as Json);
    for (const value of Object.values(tree)) eachBody(value, visit);
  }
}

/** The state path a bind reads, such as `atoms.dialogOpen` for `@state.atoms.dialogOpen`, else nothing. */
const statePath = (value: unknown): string | undefined => (typeof value === 'string' && /^@state\.[\w.]+$/.test(value) ? value.slice('@state.'.length) : undefined);

/** A handle from the value's name: `dialogOpen` gives `dialog`, `isOpen` gives `window`. */
function handleFrom(path: string): string {
  const last = path.split('.').pop() ?? '';
  const bare = last.replace(/Open$/, '').replace(/^(is|show)(?=[A-Z])/, '');
  const word = bare === '' ? 'window' : bare;
  return word.charAt(0).toLowerCase() + word.slice(1);
}

/** The name of the action a step runs, in any of the ways the shorthand writes one. */
function actionOf(step: unknown): string | undefined {
  if (typeof step === 'string') return step;
  if (!isObject(step)) return undefined;
  if (typeof step['action'] === 'string') return step['action'];
  const keys = Object.keys(step);
  return keys.length === 1 && keys[0] !== undefined && keys[0].includes('.') && !['open', 'close', 'set', 'raise'].includes(keys[0]) ? keys[0] : undefined;
}

/** The actions of every state file, by name, with the file they are in. */
function actionsIn(files: JsonFiles): Map<string, { file: string; card: Json }> {
  const found = new Map<string, { file: string; card: Json }>();
  for (const [file, content] of files) {
    if (!file.startsWith('state/') || !isObject(content) || !isObject(content['actions'])) continue;
    for (const [name, card] of Object.entries(content['actions'])) if (isObject(card)) found.set(name, { file, card });
  }
  return found;
}

/** Whether any file still reads a state path, or any action still sets it. */
function stillUsed(files: JsonFiles, path: string): boolean {
  for (const [file, content] of files) {
    const text = JSON.stringify(content);
    if (text.includes(`"@state.${path}"`) || text.includes(`"@state.${path}.`)) return true;
    if (file.startsWith('state/') && isObject(content) && isObject(content['actions'])) {
      for (const card of Object.values(content['actions'])) if (isObject(card) && isObject(card['sets']) && Object.hasOwn(card['sets'], path)) return true;
    }
  }
  return false;
}

/** Whether any page or composition still runs an action by name. */
function actionRun(files: JsonFiles, name: string): boolean {
  let run = false;
  for (const [file, content] of files) {
    if (file.startsWith('state/')) continue;
    eachBody(content, (_use, body) => {
      for (const [key, value] of Object.entries(body)) {
        if (!key.startsWith('on ')) continue;
        for (const step of Array.isArray(value) ? value : [value]) if (actionOf(step) === name) run = true;
      }
    });
  }
  return run;
}

/**
 * Moves every window given `open` to its handle. `files` is every JSON file of a definition, by its path relative to the
 * definition (`pages/atoms.json`, `state/atoms.json`). The files given are not changed: the result holds the new ones.
 */
export function openByHandle(files: JsonFiles): OpenByHandleResult {
  const work: JsonFiles = new Map([...files].map(([file, content]) => [file, structuredClone(content)]));
  const windows = windowsIn(work);
  const actions = actionsIn(work);
  const touched = new Set<string>();
  const moved: string[] = [];
  const left: string[] = [];
  /** Each state path moved, by the file it was moved in, with the handle that now opens it. */
  const paths = new Map<string, { file: string; handle: string }>();

  for (const [file, content] of work) {
    if (file.startsWith('state/')) continue;
    const handles = new Set<string>();
    eachBody(content, (_use, body) => {
      if (typeof body['handle'] === 'string') handles.add(body['handle']);
    });
    eachBody(content, (use, body) => {
      if (!windows.has(use) || !Object.hasOwn(body, 'open')) return;
      const path = statePath(body['open']);
      if (path === undefined) {
        left.push(`${file}: "${use}" has open ${JSON.stringify(body['open'])}, which is not one shared value. Give it a handle and open it with { "open": "<handle>" } by hand.`);
        return;
      }
      if (paths.has(path)) {
        left.push(`${file}: "${use}" shares @state.${path} with another window. Give each its own handle by hand.`);
        return;
      }
      let handle = typeof body['handle'] === 'string' ? body['handle'] : handleFrom(path);
      if (typeof body['handle'] !== 'string') {
        const base = handle;
        for (let n = 2; handles.has(handle); n += 1) handle = `${base}${n}`;
        handles.add(handle);
      }
      const rest = Object.entries(body).filter(([key]) => key !== 'open' && key !== 'on close' && key !== 'handle');
      for (const key of Object.keys(body)) delete body[key];
      Object.assign(body, Object.fromEntries(rest), { handle });
      paths.set(path, { file, handle });
      touched.add(file);
      moved.push(`${file}: "${use}" is opened by its handle "${handle}" (was @state.${path})`);
    });
  }

  /** The step an action becomes in a file, if it opens or closes a window moved there. */
  const stepFor = (file: string, name: string): { step: Json; only: boolean; path: string } | undefined => {
    const sets = actions.get(name)?.card['sets'];
    if (!isObject(sets)) return undefined;
    for (const [path, value] of Object.entries(sets)) {
      const at = paths.get(path);
      if (at === undefined || at.file !== file || typeof value !== 'boolean') continue;
      return { step: value ? { open: at.handle } : { close: at.handle }, only: Object.keys(sets).length === 1, path };
    }
    return undefined;
  };

  const trimmed = new Set<string>();
  for (const [file, content] of work) {
    if (file.startsWith('state/')) continue;
    eachBody(content, (_use, body) => {
      for (const [key, value] of Object.entries(body)) {
        if (!key.startsWith('on ')) continue;
        const steps = Array.isArray(value) ? value : [value];
        let changed = false;
        const next = steps.flatMap(step => {
          const name = actionOf(step);
          const found = name === undefined ? undefined : stepFor(file, name);
          if (found === undefined || name === undefined) return [step];
          changed = true;
          if (found.only) return [found.step];
          // The action sets other values too: it stays, and no longer sets this one.
          trimmed.add(`${name}|${found.path}`);
          return [step, found.step];
        });
        if (!changed) continue;
        body[key] = next.length === 1 ? next[0] : next;
        touched.add(file);
      }
    });
  }
  for (const one of trimmed) {
    const [name = '', path = ''] = one.split('|');
    const held = actions.get(name);
    if (held === undefined || !isObject(held.card['sets'])) continue;
    delete held.card['sets'][path];
    touched.add(held.file);
  }

  // A value nothing reads or sets any more leaves its slice, and an action that only set it leaves too.
  for (const path of paths.keys()) {
    for (const [name, held] of actions) {
      const sets = held.card['sets'];
      if (!isObject(sets) || Object.keys(sets).length !== 1 || !Object.hasOwn(sets, path) || actionRun(work, name)) continue;
      const content = work.get(held.file);
      if (isObject(content) && isObject(content['actions'])) delete content['actions'][name];
      actions.delete(name);
      touched.add(held.file);
    }
    if (stillUsed(work, path)) continue;
    const [slice = '', ...restOfPath] = path.split('.');
    const key = restOfPath.join('.');
    for (const [file, content] of work) {
      if (!file.startsWith('state/') || !isObject(content) || !isObject(content['slices'])) continue;
      const held = content['slices'][slice];
      if (!isObject(held)) continue;
      for (const part of ['shape', 'initial']) {
        const inner = held[part];
        if (isObject(inner) && Object.hasOwn(inner, key)) {
          delete inner[key];
          touched.add(file);
        }
      }
    }
  }

  const changed: JsonFiles = new Map([...touched].map(file => [file, work.get(file)]));
  return { changed, moved, left };
}
