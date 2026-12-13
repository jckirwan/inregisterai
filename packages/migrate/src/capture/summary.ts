/**
 * capture.md: the short summary a rebuild reads first. What the capture fitted, what it could not, and how sure it is
 * of each, then where to go next. Every list and table is in details.md and section-map.md, so this stays under
 * forty lines on any site.
 */
import type { BrandDraft } from './brand-draft.ts';
import type { RoutePlan } from './map.ts';
import type { SectionsFile } from './run.ts';
import type { StylesFile } from './styles.ts';

/** The most lines capture.md may have. A test holds it. */
export const SUMMARY_LINES = 40;

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const listed = (items: readonly string[], most = 5): string => (items.length <= most ? items.join(', ') : `${items.slice(0, most).join(', ')} and ${items.length - most} more`);

export function captureSummary(input: { sections: SectionsFile; styles: StylesFile; brand: BrandDraft; map: readonly RoutePlan[] }): string {
  const { sections, styles, brand, map } = input;
  const errors = brand.problems.filter(p => p.severity === 'error').length;
  const warnings = brand.problems.length - errors;
  const value = (name: string): string | undefined => brand.settings.find(s => s.name === name)?.value;
  const how = (h: string): number => brand.settings.filter(s => s.how === h).length;
  const measured = (prefix: RegExp): number => brand.settings.filter(s => s.how === 'measured' && prefix.test(s.name)).length;

  const rows: [string, string, string][] = [];
  rows.push(['Colours', `${plural(measured(/^--(color|palette)-/), 'role')} measured: page ${value('--color-surface') ?? 'not seen'}, text ${value('--color-text') ?? 'not seen'}, action ${value('--color-action') ?? 'not seen'}`, 'sure: read from the most used values']);
  const font = value('--font-body');
  rows.push(['Type', `body ${value('--text-body') ?? 'base'}, heading ${value('--heading-size') ?? 'base'}${value('--display-size') === undefined ? '' : `, display ${value('--display-size')}`}${font === undefined ? '' : `, face ${font.split(',')[0]}`}`, 'sure: read from running text and headings']);
  const byScale = [...new Set(brand.added.map(a => a.scale))].map(scale => `${scale} ${brand.added.filter(a => a.scale === scale).map(a => `\`${a.step}\` ${a.value}`).join(', ')}`);
  rows.push(['Steps added', brand.added.length === 0 ? 'none needed' : listed(byScale, 4), 'sure: each is a value the site uses, named and placed by size']);
  rows.push(['Space', 'steps 1 to 8 keep the block defaults; other lengths are the added space steps above', 'sure: blocks keep their own room']);
  const k = brand.buttons;
  const classified = k.buttons.length - k.unclassified.length;
  rows.push(['Buttons', k.buttons.length === 0 ? 'none seen' : k.kinds.filter(x => x.count > 0).map(x => `${x.count} ${x.kind}`).join(', '), k.buttons.length === 0 ? 'base brand' : k.unclassified.length === 0 ? 'sure: every button classified' : `likely: ${classified} of ${k.buttons.length} classified`]);
  if (brand.tap !== undefined) rows.push(['Tap size', `${value('--tap-min') ?? `${brand.tap.value}px`}, ${plural(brand.tap.exceptions.length, 'smaller control')} listed`, /primary/.test(brand.tap.from) ? 'likely: no height was clearly most shared' : 'sure: the height most controls share']);
  if (brand.ordered.length > 0) rows.push(['Moved to keep order', listed(brand.ordered.map(o => `\`${o.name}\``)), 'likely: check by eye']);

  const lines: string[] = [];
  lines.push(`# Capture of ${sections.url}`, '');
  lines.push(`Routes ${sections.routes.map(r => `\`${r.route}\``).join(', ')} at ${styles.widths.join(', ')}px. ${errors === 0 ? `The check passes the draft in \`brand/\`: 0 errors, ${plural(warnings, 'warning')}.` : `The check still refuses the draft in \`brand/\`: ${plural(errors, 'error')}. See details.md.`}`, '');
  const sectionCount = map.reduce((n, r) => n + r.sections.length, 0);
  const withBlocks = map.reduce((n, r) => n + r.sections.filter(s => s.blocks.length > 0).length, 0);
  lines.push(`Start from \`section-map.md\`: suggested blocks for ${withBlocks} of ${plural(sectionCount, 'section')}. Name steps, never values. Open \`details.md\` only to look one up.`, '');
  lines.push('## Fitted', '', '| What | Result | How sure |', '|---|---|---|');
  for (const [what, result, sure] of rows) lines.push(`| ${what} | ${result.replace(/\|/g, '\\|')} | ${sure} |`);
  lines.push('');

  const gapKinds = [...new Set(brand.gaps.map(g => g.category))].map(c => `${c} ${brand.gaps.filter(g => g.category === c).length}`);
  const not: [string, string, string][] = [];
  if (brand.gaps.length > 0) not.push(['Gaps: values no step can hold', listed(gapKinds), 'use the nearest setting, listed in details.md']);
  if (brand.reverted.length > 0) not.push(['Refused by the check', listed(brand.reverted.map(r => `\`${r.name}\``)), 'set by eye; the reason is in details.md']);
  if (k.unclassified.length > 0) not.push(['Buttons not classified', listed(k.unclassified.map(b => `"${b.words}"`)), 'choose each one\'s emphasis by eye']);
  if (how('base') > 0) not.push(['Not seen on the site', `${plural(how('base'), 'setting')} keep the base brand's value`, 'a guess: set by eye only where the site draws that part']);
  const fonts = brand.fonts.filter(f => f.loadedBySite && f.refused === undefined);
  if (fonts.length > 0) not.push(['Font licence', listed(fonts.map(f => `"${f.family}"`)), 'not known: write it in before release']);
  lines.push('## Not fitted', '');
  if (not.length === 0) lines.push('Nothing.', '');
  else {
    lines.push('| What | Which | Next |', '|---|---|---|');
    for (const [what, which, next] of not) lines.push(`| ${what} | ${which.replace(/\|/g, '\\|')} | ${next} |`);
    lines.push('');
  }
  lines.push('## Files', '');
  lines.push('- `section-map.md`: each section of each route, with the blocks that may draw it.');
  lines.push('- `details.md`: every step, gap, button, setting and hover look, with where it came from.');
  lines.push('- `brand/`: the draft definition. `screens/`: a screenshot per route and width. `sections.json`, `styles.json`: the raw reads.');
  return `${lines.join('\n')}\n`;
}
