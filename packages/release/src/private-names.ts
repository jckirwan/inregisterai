/**
 * The minifier names private class members with short names, and one of them is `#_`. Node and browsers accept that, but
 * Next.js's compiler (SWC) refuses a class that has a static field and a private method named `#_`: it reports
 * "duplicate private name #_", because its own rewrite of the static field adds a private name of the same spelling. A
 * site that keeps the release in its own folder, rather than in node_modules, runs every file through that compiler.
 *
 * So the release builder gives every private member named `#_` another name before a file is written. The name is
 * found by reading the file as JavaScript, not by searching its text, so a `#_` inside a string or a comment is left alone.
 */
import ts from 'typescript';

/** The private name some compilers keep for themselves. */
export const RESERVED_PRIVATE_NAME = '#_';

/** Where each private name spelled `#_` starts in `code`, read as a JavaScript module. */
export function reservedPrivateNames(code: string, fileName = 'file.js'): number[] {
  const source = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const found: number[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isPrivateIdentifier(node) && node.text === RESERVED_PRIVATE_NAME) found.push(node.getStart(source));
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** `code` with every private name `#_` renamed to a private name the file does not use yet. */
export function renameReservedPrivateNames(code: string, fileName = 'file.js'): string {
  const starts = reservedPrivateNames(code, fileName);
  if (starts.length === 0) return code;
  let name = '#_ir';
  for (let n = 2; new RegExp(`${name}(?![\\w$])`).test(code); n += 1) name = `#_ir${n}`;
  let renamed = '';
  let at = 0;
  for (const start of starts) {
    renamed += code.slice(at, start) + name;
    at = start + RESERVED_PRIVATE_NAME.length;
  }
  return renamed + code.slice(at);
}
