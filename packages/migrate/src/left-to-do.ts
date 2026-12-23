/** `drift-scan/left-to-do.md`: what `migrate` did not do, page by page, in words an AI tool can act on (0027). */
import { RELEASE_VERSION } from '../../web/src/release.ts';
import type { FindingRow, FindingsFile } from './findings.ts';
import type { SwapLeft } from './swap.ts';

export interface LeftInput {
  readonly findings: FindingsFile;
  readonly swapLeft: readonly SwapLeft[];
  readonly noRule: readonly { file: string; name: string; recipe?: string }[];
  readonly fixLeft: readonly { finding: FindingRow; reason: string }[];
  readonly held: ReadonlyMap<string, number>;
  readonly draft: string | undefined;
  readonly scanned: string;
}

export function leftToDo(input: LeftInput): string {
  const pages = new Map<string, string[]>();
  const add = (file: string, line: string): void => void pages.set(file, [...(pages.get(file) ?? []), line]);
  const reasons = new Map(input.fixLeft.flatMap(l => (l.finding.key === undefined ? [] : [[l.finding.key, l.reason] as const])));
  for (const f of input.findings.findings) {
    const why = f.key === undefined ? undefined : reasons.get(f.key);
    add(f.file, `- [ ] line ${f.line}, \`${f.kind}\`: ${f.what} ${f.instead}${why === undefined ? '' : ` Not fixed for you: ${why}`}`);
  }
  for (const l of input.swapLeft) add(l.file, `- [ ] line ${l.line}, \`${l.name}\` not swapped: ${l.reason}`);
  for (const one of input.noRule) add(one.file, `- [ ] \`${one.name}\`: ${one.recipe === undefined ? 'no recipe yet. Use `find` for the job it does.' : `use the recipe \`${one.recipe}\` by hand. It has no rewrite rule.`}`);

  const out = [
    '# Left to do',
    '',
    '## Do this in order',
    '',
    '1. Read what changed with `git diff`, and commit it.',
    '2. Set the site up to draw the `ir-` elements, as below. Until then a swapped element is an empty box.',
    '3. Connect your AI tool to the registry, as docs/ai-tools.md in the InRegisterAi repository says.',
    '4. Give it this file, and have it take one file at a time, from the top.',
    '5. Finish the draft definition: work through its `TODO.md` until the check passes.',
    '6. Serve it from a registry.',
    '7. In the site, follow it live with `followRegistry`, taking the `brands` key. docs/using-in-a-site.md, "Following a registry live", in the InRegisterAi repository shows how.',
    '8. Then take out `src/inregister/brands.css` (`inregister/brands.css` with no `src` folder) and the line that imports it. It is a copy, and a change to the definition never reaches it.',
    '',
    '## For your AI tool',
    '',
    'Take one file at a time. For each finding, ask the registry for the steps with the MCP prompt `migrate-finding`, giving it `kind`, `file`, `line`, `what` and `instead` from the line below. Look with `find` before you write anything, and scan again after each change:',
    '',
    `    npx @inregisterai/scan ${input.scanned === '' ? '.' : input.scanned}`,
    '',
    '## Before an `ir-` element can draw',
    '',
    'An `ir-` element with nothing registered is an empty box. `migrate` swaps a library component only when it finds all of these:',
    '',
    'Run `npx @inregisterai/migrate` in the site\'s folder and say yes: it adds the release, writes `src/inregister/` and does the steps below. To do them by hand:',
    '',
    `1. The release in the site: \`npm install --save-exact @inregister/release@npm:@inregisterai/release@${RELEASE_VERSION}\`, or your package manager\'s own add with the same spec.`,
    '2. The blocks imported and defined, once, in the browser: `import "@inregister/release"`, or one import for each block, then `customElements.define` for each of `registeredBlocks()`, or `defineBlocks()`.',
    '3. The stylesheet `@inregister/release/ir-atoms.css`, loaded.',
    '4. A brand stylesheet `brands.css`, loaded after it, written by `npx inregister generate <definition> <folder>`. The check must pass first. A brand sets every setting in `library/brands/required.json`, and the draft\'s `brands/draft.css` already does.',
    '5. For TypeScript, the element types: `/// <reference types="@inregister/release/react" />`.',
    '',
    'The full steps are in docs/using-in-a-site.md of the InRegisterAi repository.',
  ];
  if (input.held.size > 0) {
    out.push('', `Held back until then: ${[...input.held].map(([tag, n]) => `${n} to \`${tag}\``).join(', ')}. Run \`npx @inregisterai/scan\` and \`npx @inregisterai/migrate\` again after. If you will mount them later, \`--swap\` makes the change now.`);
  }
  if (input.draft !== undefined) out.push('', `The draft definition is in \`${input.draft}\`. Work through its \`TODO.md\` too.`);
  for (const [file, lines] of [...pages].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))) out.push('', `## ${file}`, '', ...lines);
  return `${out.join('\n')}\n`;
}
