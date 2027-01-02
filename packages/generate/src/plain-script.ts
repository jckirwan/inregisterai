/**
 * TypeScript, or JSX, as the plain JavaScript a browser runs: types and comments taken out, nothing bundled in, nothing made older.
 *
 * It is the same code under Node, under Bun and in a browser, since a release's tool runs in all three and has to write the same
 * file in each (#556). Throws when the code does not parse.
 */
import { transform } from 'sucrase';
// @ts-ignore: Sucrase ships this file's types beside another copy of it, where TypeScript does not look.
import { parse as parseUntyped } from 'sucrase/dist/esm/parser/index.js';

const parse = parseUntyped as (code: string, jsx: boolean, typescript: boolean, flow: boolean) => { readonly tokens: readonly { readonly start: number; readonly end: number }[] };

export function plainScript(code: string, kind: 'js' | 'ts' | 'tsx'): string {
  const transforms = kind === 'js' ? [] : kind === 'ts' ? (['typescript'] as const) : (['typescript', 'jsx'] as const);
  const plain = transform(code, { transforms: [...transforms], jsxRuntime: 'automatic', production: true, disableESTransforms: true }).code;
  // Between two tokens there is only space and comments. A site's comments are its own, and a visitor should not download them.
  let out = '';
  let end = 0;
  const gap = (text: string): string => (text === '' ? '' : text.includes('\n') ? `\n${/[^\n]*$/.exec(text)?.[0].replace(/\S/g, '') ?? ''}` : ' ');
  for (const token of parse(plain, false, false, false).tokens) {
    if (token.start < end) continue;
    out += `${gap(plain.slice(end, token.start))}${plain.slice(token.start, token.end)}`;
    end = token.end;
  }
  return `${out.trim()}\n`;
}
