/**
 * Names that a site's bundler cannot make clash (issue 436).
 *
 * A bundler puts many files in one scope, so it renames. When a name is taken, Bun adds a number to it: `I` becomes `I2`,
 * or `I7`. Before 1.4.1 it names a file one top-level statement at a time, so a local in an early function can be given
 * the name of a helper declared further down the same file. The local then hides the helper, and the function calls the
 * wrong thing. The release is minified, so it is full of names such as `I` and `I7`, and which ones meet is luck.
 *
 * So the release builder keeps two sets of names apart: a top-level name and a local in the same file never differ only by the
 * number at the end. Where they do, the top-level name gets a `$`: `I7` becomes `I7$`. A number added to a local never makes a
 * name that ends in `$`, and a number added to `I7$` never makes a local's name. This holds whatever the site calls its own things.
 *
 * Names stay minified. The file is read as JavaScript, so a property, a string or a local of the same spelling is left alone.
 * The CommonJS files need none of this: a bundler wraps each in a function and names all of its top level at once.
 */
import ts from 'typescript';

interface FileNames {
  readonly source: ts.SourceFile;
  readonly checker: ts.TypeChecker;
  /** Every name declared at the top of the file, imports included. */
  readonly top: ReadonlyMap<string, ts.Symbol>;
  /** Every name declared inside a function, a class or a block. */
  readonly locals: ReadonlySet<string>;
}

/** A name without the number at its end: what a bundler adds a number to. */
const stem = (name: string): string => name.replace(/\d+$/, '');

/** Whether both are one name. A name exported where it is declared has a symbol inside the file and one for its export. */
function same(checker: ts.TypeChecker, a: ts.Symbol | undefined, b: ts.Symbol | undefined): boolean {
  return a !== undefined && b !== undefined && checker.getExportSymbolOfSymbol(a) === checker.getExportSymbolOfSymbol(b);
}

function visitIdentifiers(source: ts.SourceFile, each: (node: ts.Identifier) => void): void {
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) each(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/** Whether `node` is the name in a declaration of a variable, a parameter, a function or a class. */
function declares(node: ts.Identifier): boolean {
  const { parent } = node;
  return (ts.isVariableDeclaration(parent) || ts.isBindingElement(parent) || ts.isParameter(parent) || ts.isFunctionDeclaration(parent) || ts.isFunctionExpression(parent) || ts.isClassLike(parent)) && parent.name === node;
}

function readNames(code: string): FileNames {
  const name = '/file.js';
  const source = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const options: ts.CompilerOptions = { allowJs: true, noLib: true, noResolve: true, types: [], target: ts.ScriptTarget.Latest, module: ts.ModuleKind.ESNext, moduleDetection: ts.ModuleDetectionKind.Force };
  const host: ts.CompilerHost = {
    getSourceFile: file => (file === name ? source : undefined),
    getDefaultLibFileName: () => '/lib.d.ts',
    writeFile: () => {},
    getCurrentDirectory: () => '/',
    getCanonicalFileName: file => file,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: file => file === name,
    readFile: () => undefined,
  };
  const checker = ts.createProgram([name], options, host).getTypeChecker();
  const top = new Map<string, ts.Symbol>();
  for (const symbol of checker.getSymbolsInScope(source, ts.SymbolFlags.Value | ts.SymbolFlags.Alias)) {
    if (symbol.declarations?.some(at => at.getSourceFile() === source) === true) top.set(symbol.name, symbol);
  }
  const locals = new Set<string>();
  visitIdentifiers(source, node => {
    if (declares(node) && !same(checker, checker.getSymbolAtLocation(node), top.get(node.text))) locals.add(node.text);
  });
  return { source, checker, top, locals };
}

/** The top-level names a bundler's numbering could confuse with a local of the same file. */
function clashing({ top, locals }: FileNames): string[] {
  const byStem = new Map<string, string[]>();
  for (const name of locals) byStem.set(stem(name), [...(byStem.get(stem(name)) ?? []), name]);
  return [...top.keys()].filter(name => byStem.get(stem(name))?.some(local => local !== name) === true);
}

/** The top-level names of an ES module that a bundler's numbering could confuse with a local. Empty when it is safe to ship. */
export function clashingTopLevelNames(code: string): string[] {
  return clashing(readNames(code));
}

/** What to write in place of `node` when it stands for a top-level name that is now called `next`. */
function written(node: ts.Identifier, next: string): string {
  const { parent } = node;
  if (ts.isShorthandPropertyAssignment(parent)) return `${node.text}:${next}`;
  if (ts.isBindingElement(parent) && parent.name === node && parent.propertyName === undefined && parent.dotDotDotToken === undefined && ts.isObjectBindingPattern(parent.parent)) return `${node.text}:${next}`;
  if (ts.isImportSpecifier(parent) && parent.propertyName === undefined) return `${node.text} as ${next}`;
  if (ts.isExportSpecifier(parent) && parent.propertyName === undefined) return `${next} as ${node.text}`;
  return next;
}

/** The symbol `node` stands for as a value, or nothing when it is only a property's or an export's name. */
function standsFor(node: ts.Identifier, checker: ts.TypeChecker): ts.Symbol | undefined {
  const { parent } = node;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return undefined;
  if (ts.isPropertyAssignment(parent) && parent.name === node) return undefined;
  if (ts.isBindingElement(parent) && parent.propertyName === node) return undefined;
  if (ts.isImportSpecifier(parent) && parent.propertyName === node) return undefined;
  if (ts.isShorthandPropertyAssignment(parent) && parent.name === node) return checker.getShorthandAssignmentValueSymbol(parent);
  if (ts.isExportSpecifier(parent)) {
    if (parent.parent.parent.moduleSpecifier !== undefined || (parent.propertyName ?? parent.name) !== node) return undefined;
    return checker.getExportSpecifierLocalTargetSymbol(parent);
  }
  return checker.getSymbolAtLocation(node);
}

/** `code`, an ES module, with every top-level name that could clash renamed. What it exports keeps its names. */
export function keepTopLevelNamesApart(code: string): string {
  const names = readNames(code);
  const { source, checker, top, locals } = names;
  const taken = new Set<string>();
  visitIdentifiers(source, node => taken.add(node.text));
  const localStems = new Set([...locals].map(stem));
  const renames = new Map<string, string>();
  for (const name of clashing(names)) {
    if (top.get(name)?.declarations?.some(at => (ts.getCombinedModifierFlags(at) & ts.ModifierFlags.Export) !== 0) === true) {
      throw new Error(`The top-level name ${name} is exported where it is declared, so renaming it would rename the export. Export it in a list.`);
    }
    let next = `${name}$`;
    while (taken.has(next) || localStems.has(next)) next += '$';
    taken.add(next);
    renames.set(name, next);
  }
  if (renames.size === 0) return code;
  let out = '';
  let at = 0;
  visitIdentifiers(source, node => {
    const next = renames.get(node.text);
    if (next === undefined || !same(checker, standsFor(node, checker), top.get(node.text))) return;
    out += code.slice(at, node.getStart(source)) + written(node, next);
    at = node.end;
  });
  return out + code.slice(at);
}
