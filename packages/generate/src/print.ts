import { PRINT_USES, hiddenInPrint, printOverrides, resolveToken } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { BLOCKS_LAYER } from './layer.ts';
import { webSettingName, webSettingValue } from './web.ts';

/** The attribute the page drawer writes on what a node draws when the node says `print` (0032). */
export const PRINT_ATTRIBUTE = 'data-ir-print';

/** A margin the stylesheet may write into `@page`: one to four lengths, each a plain number and a unit a page is measured in. */
export const PRINT_MARGIN = /^(\d*\.?\d+(mm|cm|in|pt|px)|0)( (\d*\.?\d+(mm|cm|in|pt|px)|0)){0,3}$/;

/** A rule written the way the blocks' layer writes its rules: `a{display:none!important}`. */
function compact(rule: string): string {
  return rule.replace(/ \{ /g, '{').replace(/; \}$/, '}').replace(/: /g, ':').replace(/; /g, ';').replace(/ !important/g, '!important');
}

/**
 * The print styles (0032), written into the brand stylesheet after the brands, so a site that has the brands has print.
 *
 * - Paper and ink: in each brand, every setting the floors measure points at the white paper or at one of the brand's
 *   `--print-*` inks, and body text takes the print size. The page's margins are the default brand's `--print-margin`.
 * - What is on paper: a block whose card says `hidden` (controls, navigation, overlays) is not, unless its use says
 *   `print: show` or `only`. A use that says `hide` is not; one that says `only` is on paper and never on screen.
 * - A closed dialog or drawer whose use says `show` or `only` prints its panel where it sits, as plain page content.
 * - Every link prints its address after its words, links within the site too. A link to a place on the same page does not,
 *   since it has no address to visit from paper.
 */
export function printStylesheet(definition: Definition): string {
  const { manifest } = definition;
  const overrides = Object.entries(printOverrides(definition))
    .map(([name, value]) => `  ${webSettingName(name)}: ${webSettingValue(value)};`)
    .join('\n');
  const gates = manifest.brands.flatMap(id => [`[data-brand="${id}"]`, `:host([data-brand="${id}"])`, ...(id === manifest.defaultBrand ? [':root:not([data-brand])', ':host(:not([data-brand]))'] : [])]);
  const margin = resolveToken('--print-margin', definition.brands[manifest.defaultBrand] ?? {}, definition.sharedTokens)?.trim();
  const page = margin !== undefined && PRINT_MARGIN.test(margin) ? `@page { margin: ${margin}; }\n` : '';
  const kept = PRINT_USES.filter(use => use !== 'hide').map(use => `[${PRINT_ATTRIBUTE}="${use}"]`);
  const hidden = hiddenInPrint(definition).map(name => `ir-${name}`);
  const onPaper = `:is(${kept.join(', ')})`;
  const rules = [
    ...(hidden.length === 0 ? [] : [`:is(${hidden.join(', ')}):not(${kept.join(', ')}) { display: none !important; }`]),
    `[${PRINT_ATTRIBUTE}="hide"] { display: none !important; }`,
    `${onPaper} > dialog { display: block !important; position: static !important; inset: auto !important; inline-size: auto !important; block-size: auto !important; max-inline-size: none !important; max-block-size: none !important; margin: 0 !important; overflow: visible !important; translate: none !important; transform: none !important; opacity: 1 !important; box-shadow: none !important; }`,
    `${onPaper} > dialog::backdrop { display: none !important; }`,
    'a[href]:not([href^="#"])::after { content: " (" attr(href) ")"; overflow-wrap: anywhere; }',
  ];
  return [
    '/* Print (record 0032): paper and ink from each brand\'s print settings, what is on paper, and every link\'s address. */',
    '@media print {',
    `${gates.join(',\n')} {\n${overrides}\n}`,
    page,
    `@layer ${BLOCKS_LAYER} {\n${rules.map(compact).join('\n')}\n}`,
    '}',
    `@media not print {\n@layer ${BLOCKS_LAYER} {\n${compact(`[${PRINT_ATTRIBUTE}="only"] { display: none !important; }`)}\n}\n}`,
    '',
  ].join('\n');
}
