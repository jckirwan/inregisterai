/**
 * One source file as the TypeScript parser reads it. It is only parsed: nothing in it is run, and no other file is opened.
 * The swap asks it what is an element, what a name stands for, and what is around a use (0285). This module brings the whole
 * parser with it, so it is loaded only when a swap is planned.
 */
import ts from 'typescript';
import type { Import } from './imports.ts';

/** One element around another: its name as written, its attributes, and whether the other stands in an attribute of it. */
export interface Around {
  readonly name: string;
  readonly attrs: string;
  readonly inAttribute: boolean;
  /** Where its opening tag starts. */
  readonly at: number;
  /** Its name stands for something the file imports. */
  readonly imported: boolean;
  /** Whether it may be drawn as another component: it has an `as`, `component`, `render` or `asChild`, or a spread that may hold one. */
  readonly posing: boolean;
  /** One of React's own that draws nothing and hands nothing on, such as `Fragment`. */
  readonly silent: boolean;
}

/** One element of the file. */
export interface Element extends Omit<Around, 'inAttribute'> {
  /** Where its opening tag ends. */
  readonly end: number;
  /** Its closing tag, when it has one. */
  readonly close?: { readonly at: number; readonly end: number };
  /** How many attributes it has, spreads too. */
  readonly attributes: number;
  /** Whether it stands among the words and elements of another, where JSX drops room at the start and the end of a line. */
  readonly child: boolean;
}

/** What a name stands for when it is the value a `useState` holds: what sets it, and the kind of literal it starts as. */
export interface HeldState {
  readonly setter: string;
  readonly type: 'string' | 'boolean' | 'number';
}

export interface Tree {
  /** Every element, in the order they start. */
  readonly elements: readonly Element[];
  readonly named: (name: string) => readonly Element[];
  readonly at: (at: number) => Element | undefined;
  /** The elements around one, the outermost first. Fragments written `<>` are none. */
  readonly around: (element: Element) => readonly Around[];
  /** Why what draws the element may hand it to another component, out of sight of the elements around it. Undefined when it does not. */
  readonly handedOver: (element: Element) => string | undefined;
  readonly imports: readonly Import[];
  /** The state a name stands for at an element, when it is one that starts as a plain literal. */
  readonly stateAt: (element: Element, name: string) => HeldState | undefined;
  /** Whether a name stands for a function at an element: what sets a state, or one the file writes. */
  readonly functionAt: (element: Element, name: string) => boolean;
  /** What to change so that the imports of these names go, for each that nothing in the file stands for any more. */
  readonly withoutImports: (names: ReadonlySet<string>) => readonly { readonly from: number; readonly to: number; readonly text: string }[];
  /** Why the file is not to be changed. What was read of it may be wrong. */
  readonly broken?: string;
}

/** The longest file read, in characters. Nobody writes a longer one by hand. */
const MOST_LONG = 1_000_000;
const TOO_DEEP = 'The file is nested too deep to be read, so nothing in it is swapped.';

const kindOf = (file: string): ts.ScriptKind => (/\.[mc]?ts$/.test(file) ? ts.ScriptKind.TS : file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.JSX);

/** Every node, parents first. Not by recursion, so a deep file ends it no sooner than it ended the parser. */
function each(root: ts.Node, visit: (node: ts.Node) => void): void {
  const waiting: ts.Node[] = [root];
  for (let node = waiting.pop(); node !== undefined; node = waiting.pop()) {
    visit(node);
    ts.forEachChild(node, child => void waiting.push(child));
  }
}

/** The name of a tag with its members, such as `Tabs.List`, however it is spaced. */
function nameOf(tag: ts.JsxTagNameExpression): string {
  const parts: string[] = [];
  let at: ts.Node = tag;
  for (; ts.isPropertyAccessExpression(at); at = at.expression) parts.unshift(at.name.text);
  return [ts.isIdentifier(at) ? at.text : ts.isJsxNamespacedName(at) ? `${at.namespace.text}:${at.name.text}` : 'this', ...parts].join('.');
}

const isBlock = (node: ts.Node): boolean =>
  ts.isBlock(node) || ts.isSourceFile(node) || ts.isModuleBlock(node) || ts.isCaseBlock(node) || ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node) || ts.isCatchClause(node) || ts.isClassStaticBlockDeclaration(node) || ts.isFunctionLike(node);
const isVarScope = (node: ts.Node): boolean => ts.isSourceFile(node) || ts.isModuleBlock(node) || ts.isClassStaticBlockDeclaration(node) || ts.isFunctionLike(node);
function up(from: ts.Node, test: (node: ts.Node) => boolean): ts.Node {
  let at = from;
  while (at.parent !== undefined && !test(at)) at = at.parent;
  return at;
}

/** The names a file gives to things, by the part of the file each holds in. */
type Scopes = Map<ts.Node, Map<string, ts.Node>>;

/** Notes the name a node gives, in the part of the file where it stands for that node. */
function note(node: ts.Node, scopes: Scopes): void {
  const put = (scope: ts.Node, name: ts.Node | undefined, what: ts.Node): void => {
    if (name === undefined || !ts.isIdentifier(name)) return;
    const names = scopes.get(scope) ?? new Map<string, ts.Node>();
    scopes.set(scope, names);
    // Where a file gives one name twice, an import is not certainly what it stands for.
    if (!names.has(name.text) || !isImport(what)) names.set(name.text, what);
  };
  if (ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node)) {
    let owner: ts.Node = node;
    while (ts.isBindingElement(owner) || ts.isObjectBindingPattern(owner) || ts.isArrayBindingPattern(owner)) owner = owner.parent;
    const hoisted = ts.isVariableDeclaration(owner) && ts.isVariableDeclarationList(owner.parent) && (owner.parent.flags & ts.NodeFlags.BlockScoped) === 0;
    put(ts.isParameter(owner) ? owner.parent : up(owner.parent, hoisted ? isVarScope : isBlock), node.name, node);
  } else if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isEnumDeclaration(node) || ts.isModuleDeclaration(node) || ts.isImportEqualsDeclaration(node)) put(up(node.parent, isBlock), node.name, node);
  else if (ts.isFunctionExpression(node) || ts.isClassExpression(node)) put(node, node.name, node);
  else if (isImport(node)) put(node.getSourceFile(), (node as ts.ImportSpecifier).name, node);
}
const isImport = (node: ts.Node): boolean => ts.isImportClause(node) || ts.isNamespaceImport(node) || ts.isImportSpecifier(node);

const SILENT = new Set(['Fragment', 'StrictMode', 'Suspense', 'Profiler']);
const capital = (name: ts.Node | undefined): boolean => name !== undefined && ts.isIdentifier(name) && /^[A-Z]/.test(name.text);

/** What a call is of, as far as its last name: `map` of `list.map(...)`. */
const calledOf = (call: ts.CallExpression): string => (ts.isIdentifier(call.expression) ? call.expression.text : ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : '');
const DRAWS = /^(?:render|rerender|renderTo\w+|hydrate|hydrateRoot|createPortal)$/;
const LISTS = /^(?:map|flatMap)$/;

const IN_CALL = 'It is handed to a call, which may give it to another component with props of its own, so the use is left alone.';
const IN_VALUE = 'It is held in a value, which may be drawn inside another component that hands it something, so the use is left alone.';
const IN_FUNCTION = 'It is drawn by a function that is no component, whose answer may be handed to another component, so the use is left alone.';

/** Follows what an element is part of, out to the component that draws it. */
function handedOver(from: ts.Node, called: ReadonlySet<ts.Node>): string | undefined {
  let node = from;
  /** It is in an object that no element around it takes. */
  let inObject = false;
  for (let parent = node.parent; parent !== undefined; node = parent, parent = node.parent) {
    if (ts.isObjectLiteralExpression(parent)) inObject = true;
    else if (ts.isJsxElement(parent) || ts.isJsxSelfClosingElement(parent) || ts.isJsxFragment(parent)) inObject = false;
    if (ts.isReturnStatement(parent) || ts.isFunctionLike(parent)) {
      const made = ts.isReturnStatement(parent) ? up(parent, ts.isFunctionLike) : parent;
      if (!ts.isFunctionLike(made)) return undefined;
      // A default of a parameter is a value.
      if (ts.isParameter(node) || inObject) return IN_VALUE;
      // What the file calls by hand gives its answer to whoever calls, whatever its name.
      if (called.has(made)) return IN_FUNCTION;
      if (capital(made.name) || (ts.isMethodDeclaration(made) && ts.isClassLike(made.parent) && ts.isIdentifier(made.name) && made.name.text === 'render')) return undefined;
      if (made.name !== undefined || ts.isMethodDeclaration(made)) {
        // `export default function () {}` has no name and comes below.
        return IN_FUNCTION;
      }
      if (ts.isFunctionDeclaration(made)) return undefined;
      // An unnamed function is what it is given to: a component's name, a prop, a list's `map`.
      let value: ts.Node = made;
      while (ts.isParenthesizedExpression(value.parent) || ts.isAsExpression(value.parent) || ts.isSatisfiesExpression(value.parent)) value = value.parent;
      let wrapped = false;
      let listed = false;
      while (ts.isCallExpression(value.parent)) {
        const call = value.parent;
        const name = calledOf(call);
        if (value !== call.expression && LISTS.test(name) && ts.isPropertyAccessExpression(call.expression)) {
          listed = true;
          value = call;
          break;
        }
        // `useMemo` and its like give back a value, and any other may be a component wrapped, such as `memo(...)`.
        if (/^use[A-Z]/.test(name)) return IN_CALL;
        wrapped = true;
        value = call;
        while (ts.isParenthesizedExpression(value.parent) || ts.isAsExpression(value.parent)) value = value.parent;
      }
      if (listed) {
        parent = value;
        continue;
      }
      if (ts.isVariableDeclaration(value.parent)) return capital(value.parent.name) && !called.has(value.parent) ? undefined : wrapped ? IN_CALL : IN_FUNCTION;
      if (ts.isExportAssignment(value.parent)) return undefined;
      if (ts.isJsxExpression(value.parent) && !wrapped) {
        parent = value;
        continue;
      }
      return wrapped ? IN_CALL : IN_FUNCTION;
    }
    if (ts.isCallExpression(parent) || ts.isNewExpression(parent)) {
      if (ts.isCallExpression(parent) && DRAWS.test(calledOf(parent))) continue;
      return IN_CALL;
    }
    if (ts.isVariableDeclaration(parent) || ts.isBindingElement(parent) || ts.isPropertyDeclaration(parent) || ts.isExportAssignment(parent)) return IN_VALUE;
    if (ts.isBinaryExpression(parent) && parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment) return IN_VALUE;
    if (ts.isTaggedTemplateExpression(parent) || ts.isYieldExpression(parent) || ts.isThrowStatement(parent)) return IN_CALL;
  }
  return undefined;
}

/** What a broken or unread file has: no element that can be trusted. */
const nothing = (broken: string, imports: readonly Import[] = []): Tree => ({ elements: [], named: () => [], at: () => undefined, around: () => [], handedOver: () => undefined, stateAt: () => undefined, functionAt: () => false, withoutImports: () => [], imports, broken });

export function readTree(file: string, text: string): Tree {
  if (text.length > MOST_LONG) return nothing(`The file is longer than ${MOST_LONG} characters, so nothing in it is swapped.`);
  try {
    return treeOf(file, text);
  } catch (error) {
    if (error instanceof RangeError) return nothing(TOO_DEEP);
    throw error;
  }
}

function treeOf(file: string, text: string): Tree {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kindOf(file));
  const errors = (source as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics ?? [];
  const scopes: Scopes = new Map();
  const tags: (ts.JsxOpeningElement | ts.JsxSelfClosingElement)[] = [];
  const statements: ts.ImportDeclaration[] = [];
  const names = new Map<string, ts.Identifier[]>();
  const calls: ts.Identifier[] = [];
  each(source, node => {
    note(node, scopes);
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.push(node);
    else if (ts.isImportDeclaration(node)) statements.push(node);
    else if (ts.isIdentifier(node)) {
      const same = names.get(node.text);
      if (same === undefined) names.set(node.text, [node]);
      else same.push(node);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) calls.push(node.expression);
  });
  statements.sort((a, b) => a.pos - b.pos);
  const imports = statements.flatMap(one => importOf(one));
  if (errors.length > 0) {
    const line = source.getLineAndCharacterOfPosition(Math.min(errors[0]?.start ?? 0, text.length)).line + 1;
    return nothing(`The file has a syntax error at line ${line}, so nothing in it is swapped.`, imports);
  }
  const standsFor = (name: string, from: ts.Node): ts.Node | undefined => {
    for (let at: ts.Node | undefined = from; at !== undefined; at = at.parent) {
      const found = scopes.get(at)?.get(name);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const called = new Set(calls.flatMap(name => standsFor(name.text, name) ?? []));
  /** Whether a tag is one of React's own, by what its name stands for and not by the name. */
  const isSilent = (name: string, what: ts.Node | undefined): boolean => {
    const [first, member, more] = name.split('.') as [string, string | undefined, string | undefined];
    if (more !== undefined) return false;
    // With no import, `React` is the global of that name.
    if (what === undefined) return first === 'React' && member !== undefined && SILENT.has(member);
    if (!isImport(what)) return false;
    const statement = up(what, ts.isImportDeclaration) as ts.ImportDeclaration;
    if (!ts.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== 'react') return false;
    return ts.isImportSpecifier(what) ? member === undefined && SILENT.has((what.propertyName ?? what.name).text) : member !== undefined && SILENT.has(member);
  };
  const nodes = new Map<Element, ts.Node>();
  const byNode = new Map<ts.Node, Element>();
  const byName = new Map<string, Element[]>();
  const byPlace = new Map<number, Element>();
  const elements = tags.sort((a, b) => a.pos - b.pos).map(tag => {
    const name = nameOf(tag.tagName);
    const what = standsFor(name.split('.')[0] as string, tag);
    const whole = ts.isJsxOpeningElement(tag) ? tag.parent : tag;
    const element: Element = {
      name,
      at: tag.getStart(source),
      end: tag.end,
      attrs: text.slice(tag.attributes.pos, tag.attributes.end),
      attributes: tag.attributes.properties.length,
      imported: what !== undefined && isImport(what),
      silent: isSilent(name, what),
      posing: tag.attributes.properties.some(one => ts.isJsxSpreadAttribute(one) || /^(?:as|component|render|asChild)$/.test(one.name.getText(source))),
      child: ts.isJsxElement(whole.parent) || ts.isJsxFragment(whole.parent),
      ...(ts.isJsxElement(whole) ? { close: { at: whole.closingElement.getStart(source), end: whole.closingElement.end } } : {}),
    };
    nodes.set(element, whole);
    byNode.set(whole, element);
    byPlace.set(element.at, element);
    byName.set(name, []);
    return element;
  });
  for (const element of elements) (byName.get(element.name) as Element[]).push(element);
  return {
    elements,
    named: name => byName.get(name) ?? [],
    at: at => byPlace.get(at),
    around: element => {
      const out: Around[] = [];
      let from = nodes.get(element) as ts.Node;
      for (let at = from.parent; at !== undefined; from = at, at = at.parent) {
        const one = byNode.get(at);
        // A tag that closes itself holds what is in its attributes. One with children holds those through its opening tag.
        if (one !== undefined) out.unshift({ name: one.name, attrs: one.attrs, at: one.at, imported: one.imported, silent: one.silent, posing: one.posing, inAttribute: ts.isJsxAttributes(from) || ts.isJsxOpeningElement(from) });
      }
      return out;
    },
    handedOver: element => handedOver(nodes.get(element) as ts.Node, called),
    stateAt: (element, name) => stateOf(standsFor(name, nodes.get(element) as ts.Node), setter => standsFor(setter, nodes.get(element) as ts.Node)),
    functionAt: (element, name) => isFunction(standsFor(name, nodes.get(element) as ts.Node)),
    withoutImports: unwanted => {
      const unused = new Set([...unwanted].filter(name => !(names.get(name) ?? []).some(one => isUse(one) && isImport(standsFor(name, one) ?? source))));
      return statements.flatMap(one => withoutNames(one, unused, source));
    },
    imports,
  };
}

/** Whether a name is written to use what it stands for, and not to name a member, a key or an import. What is not known counts as a use. */
function isUse(name: ts.Identifier): boolean {
  const { parent } = name;
  if (isImport(parent)) return false;
  if (ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent) || ts.isJsxAttribute(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isPropertySignature(parent)) return parent.name !== name;
  if (ts.isQualifiedName(parent)) return parent.right !== name;
  return !(ts.isBindingElement(parent) && parent.propertyName === name);
}

/** The `useState` a name is a part of, when it is one: its place in `[value, setValue]`, and the call. */
function stateCall(what: ts.Node | undefined): { place: number; names: ts.ArrayBindingPattern; call: ts.CallExpression } | undefined {
  if (what === undefined || !ts.isBindingElement(what) || what.initializer !== undefined || what.dotDotDotToken !== undefined || !ts.isArrayBindingPattern(what.parent)) return undefined;
  const names = what.parent;
  const made = names.parent;
  if (!ts.isVariableDeclaration(made) || (made.parent.flags & ts.NodeFlags.Const) === 0 || made.initializer === undefined || !ts.isCallExpression(made.initializer) || calledOf(made.initializer) !== 'useState') return undefined;
  return { place: names.elements.indexOf(what), names, call: made.initializer };
}

/** The state a name holds, when it starts as a plain literal and nothing says it may be more. `standsFor` says what the setter's name stands for there. */
function stateOf(what: ts.Node | undefined, standsFor: (name: string) => ts.Node | undefined): HeldState | undefined {
  const state = stateCall(what);
  const setter = state?.names.elements[1];
  const [start, ...more] = state?.call.arguments ?? [];
  if (state?.place !== 0 || setter === undefined || !ts.isBindingElement(setter) || !ts.isIdentifier(setter.name) || standsFor(setter.name.text) !== setter || start === undefined || more.length > 0) return undefined;
  const number = ts.isNumericLiteral(start) || (ts.isPrefixUnaryExpression(start) && start.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(start.operand));
  const type = ts.isStringLiteral(start) ? 'string' : number ? 'number' : start.kind === ts.SyntaxKind.TrueKeyword || start.kind === ts.SyntaxKind.FalseKeyword ? 'boolean' : undefined;
  const said = state.call.typeArguments?.[0]?.kind;
  const fits = said === undefined || said === (type === 'string' ? ts.SyntaxKind.StringKeyword : type === 'number' ? ts.SyntaxKind.NumberKeyword : ts.SyntaxKind.BooleanKeyword);
  return type === undefined || !fits ? undefined : { setter: setter.name.text, type };
}

function isFunction(what: ts.Node | undefined): boolean {
  if (what === undefined) return false;
  if (ts.isFunctionDeclaration(what) || stateCall(what)?.place === 1) return true;
  if (!ts.isVariableDeclaration(what) || (what.parent.flags & ts.NodeFlags.Const) === 0 || what.initializer === undefined) return false;
  const given = ts.isCallExpression(what.initializer) && calledOf(what.initializer) === 'useCallback' ? what.initializer.arguments[0] : what.initializer;
  return given !== undefined && (ts.isArrowFunction(given) || ts.isFunctionExpression(given));
}

/** One import without some of its names, or none of it when they were all. */
function withoutNames(one: ts.ImportDeclaration, unused: ReadonlySet<string>, source: ts.SourceFile): { from: number; to: number; text: string }[] {
  const clause = one.importClause;
  const bound = clause?.namedBindings;
  if (clause === undefined) return [];
  const goes = (name: ts.Identifier | undefined): boolean => name !== undefined && unused.has(name.text);
  const listed = bound !== undefined && ts.isNamedImports(bound) ? [...bound.elements] : [];
  const whole = bound !== undefined && ts.isNamespaceImport(bound) ? bound : undefined;
  const kept = listed.filter(name => !goes(name.name));
  if (!goes(clause.name) && !goes(whole?.name) && kept.length === listed.length) return [];
  const { text } = source;
  const at = one.getStart(source);
  const rest = [
    ...(clause.name === undefined || goes(clause.name) ? [] : [clause.name.text]),
    ...(whole === undefined || goes(whole.name) ? [] : [whole.getText(source)]),
    ...(kept.length === 0 ? [] : [`{ ${kept.map(name => name.getText(source)).join(', ')} }`]),
  ];
  if (rest.length === 0) {
    // Code after it on its line moves to where the import stood.
    const room = /^[ \t]*(?=[^\s])/.exec(text.slice(one.end, one.end + 200))?.[0].length ?? 0;
    return [{ from: at, to: one.end + room, text: '' }];
  }
  const own = text.slice(at, one.end);
  if (!/[\r\n]/.test(own) && !/\/[/*]/.test(text.slice(clause.getStart(source), clause.end))) return [{ from: clause.getStart(source), to: clause.end, text: `${clause.isTypeOnly ? 'type ' : ''}${rest.join(', ')}` }];
  // Over several lines, a name on a line of its own goes with its line. Any other shape is left as it is.
  return listed.flatMap(name => {
    if (!goes(name.name)) return [];
    const from = name.getStart(source);
    const comma = /^[ \t]*,/.exec(text.slice(name.end, name.end + 40))?.[0].length ?? 0;
    const alone = /(?:^|\n)[ \t]*$/.test(text.slice(Math.max(0, from - 200), from)) && /^[ \t]*\r?(?:\n|$)/.test(text.slice(name.end + comma, name.end + comma + 40));
    return alone ? [{ from, to: name.end + comma, text: '' }] : [];
  });
}

function importOf(one: ts.ImportDeclaration): Import[] {
  const clause = one.importClause;
  if (clause === undefined || !ts.isStringLiteral(one.moduleSpecifier)) return [];
  const bound = clause.namedBindings;
  return [
    {
      module: one.moduleSpecifier.text,
      ...(clause.name === undefined ? {} : { fallback: clause.name.text }),
      ...(bound !== undefined && ts.isNamespaceImport(bound) ? { whole: bound.name.text } : {}),
      names: bound !== undefined && ts.isNamedImports(bound) ? bound.elements.map(e => ({ name: (e.propertyName ?? e.name).text, local: e.name.text, type: e.isTypeOnly })) : [],
      type: clause.isTypeOnly,
      plain: true,
    },
  ];
}
