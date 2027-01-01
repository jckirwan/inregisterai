import ts from 'typescript';

/** A part smaller than this is read fast enough either way. */
const BIG = 20_000;

/**
 * A browser skims each function of a script as it arrives, and reads it in full when it is first called. The bundler puts nearly the
 * whole site in one function, which is called at once, so all of it was read twice: about 20 ms more on a slow phone, before
 * anything showed. A function in brackets is read in full the first time, so the big parts are written as one (issue 445).
 */
export function readOnce(script: string): string {
  const source = ts.createSourceFile('main.js', script, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const big: ts.MethodDeclaration[] = [];
  const look = (node: ts.Node): void => {
    // Only what holds a big part can be one of the bundler's lists of parts, and nothing inside a part is looked at.
    if (node.end - node.pos < BIG) return;
    const parts = ts.isObjectLiteralExpression(node) ? node.properties : undefined;
    if (parts?.every(part => ts.isMethodDeclaration(part) && /^\d+$/.test(script.slice(part.name.getStart(source), part.name.end))) === true) {
      big.push(...(parts as unknown as ts.MethodDeclaration[]).filter(part => part.end - part.pos >= BIG && part.modifiers === undefined && part.asteriskToken === undefined));
      return;
    }
    ts.forEachChild(node, look);
  };
  look(source);
  return big.reduceRight((text, part) => {
    const name = text.slice(part.name.getStart(source), part.name.end);
    return `${text.slice(0, part.getStart(source))}${name}:(function${text.slice(part.name.end, part.end)})${text.slice(part.end)}`;
  }, script);
}
