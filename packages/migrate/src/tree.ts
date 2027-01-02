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
  /** The lines each import stands on, first and last, counted from 0. */
  readonly importLines: readonly (readonly [number, number])[];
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
function handedOver(from: ts.Node): string | undefined {
  let node = from;
  for (let parent = node.parent; parent !== undefined; node = parent, parent = node.parent) {
    if (ts.isReturnStatement(parent) || ts.isFunctionLike(parent)) {
      const made = ts.isReturnStatement(parent) ? up(parent, ts.isFunctionLike) : parent;
      if (!ts.isFunctionLike(made)) return undefined;
      // A default of a parameter is a value.
      if (ts.isParameter(node)) return IN_VALUE;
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
      if (ts.isVariableDeclaration(value.parent)) return capital(value.parent.name) ? undefined : wrapped ? IN_CALL : IN_FUNCTION;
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
const nothing = (broken: string, imports: readonly Import[] = []): Tree => ({ elements: [], named: () => [], at: () => undefined, around: () => [], handedOver: () => undefined, imports, importLines: [], broken });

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
  each(source, node => {
    note(node, scopes);
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.push(node);
    else if (ts.isImportDeclaration(node)) statements.push(node);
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
        if (one !== undefined) out.unshift({ name: one.name, attrs: one.attrs, at: one.at, imported: one.imported, silent: one.silent, inAttribute: ts.isJsxAttributes(from) || ts.isJsxOpeningElement(from) });
      }
      return out;
    },
    handedOver: element => handedOver(nodes.get(element) as ts.Node),
    imports,
    importLines: statements.map(one => [source.getLineAndCharacterOfPosition(one.getStart(source)).line, source.getLineAndCharacterOfPosition(one.end).line] as const),
  };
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
