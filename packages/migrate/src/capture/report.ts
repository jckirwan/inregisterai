/** capture.md: what was captured, where each brand setting came from, and every value with no setting. */
import type { BrandDraft } from './brand-draft.ts';
import type { SectionsFile } from './run.ts';
import type { StylesFile } from './styles.ts';

const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const LIMIT = 40;

export function captureReport(input: { sections: SectionsFile; styles: StylesFile; brand: BrandDraft; folder: (path: string) => string }): string {
  const { sections, styles, brand } = input;
  const errors = brand.problems.filter(p => p.severity === 'error');
  const warnings = brand.problems.filter(p => p.severity === 'warning');
  const lines: string[] = [];
  lines.push(`# Capture of ${sections.url}`, '');
  lines.push(`Routes: ${sections.routes.map(r => `\`${r.route}\``).join(', ')}. Widths: ${styles.widths.join(', ')}px.`, '');
  lines.push(
    'The capture did the measuring. What is left is judgement: which blocks draw each section, and binding the data. `sections.json` lists each route\'s sections, `styles.json` every style value in use, `screens/` a full-page screenshot per route and width, and `brand/` a draft definition with one brand.',
    '',
  );

  lines.push('## Sections', '');
  lines.push('| Route | Width | Sections | Landmarks | Repeated patterns | Screenshot |', '|---|---|---|---|---|---|');
  for (const route of sections.routes) {
    for (const w of route.widths) {
      const landmarks = w.sections.filter(s => s.kind === 'landmark').map(s => s.role ?? s.tag);
      const repeated = w.sections.flatMap(s => s.repeated).map(r => `${r.count} x \`${cell(r.shape)}\``);
      lines.push(`| \`${route.route}\` | ${w.width} | ${w.sections.length} | ${landmarks.join(', ') || 'none'} | ${repeated.slice(0, 6).join(', ') || 'none'}${repeated.length > 6 ? `, and ${repeated.length - 6} more` : ''} | ${input.folder(w.screenshot)} |`);
    }
  }
  lines.push('');

  lines.push('## Brand draft', '');
  lines.push(
    `\`brand/brands/draft.css\` starts from base brand \`${brand.baseBrand}\` of \`${brand.base}\`, the one whose page colour is nearest the site's.${brand.library === undefined ? ' It names no released library, so the base definition\'s shared settings, floors, defaults and scales are copied in.' : ` It is built on the released library at \`${brand.library}\`.`}`,
    '',
  );
  lines.push(errors.length === 0 ? `The check passes it: 0 errors, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.` : `The check still refuses it: ${errors.length} errors, ${warnings.length} warnings. Each is below.`, '');
  for (const p of [...errors, ...warnings]) lines.push(`- ${p.code} ${p.where}: ${p.message}${p.fix === undefined ? '' : ` Fix: ${p.fix}`}`);
  if (brand.problems.length > 0) lines.push('');
  for (const note of brand.notes) lines.push(`- ${note}`);
  if (brand.notes.length > 0) lines.push('');

  const table = (how: string, title: string, intro: string): void => {
    const rows = brand.settings.filter(s => s.how === how);
    if (rows.length === 0) return;
    lines.push(`### ${title}`, '', intro, '', '| Setting | Value | From |', '|---|---|---|');
    for (const s of rows) lines.push(`| \`${s.name}\` | \`${cell(s.value)}\` | ${cell(s.from)} |`);
    lines.push('');
  };
  table('measured', 'Measured on the site', 'Each value was read from the rendered page.');
  table('follows', 'Following another setting', 'Each points at another setting, so it moves when that one does.');
  table('base', 'Not seen on the site', 'The capture found nothing these settings draw, so they hold the base brand\'s value. Set each one by eye, or leave it if the site never draws that part.');

  if (brand.reverted.length > 0) {
    lines.push('### Measured, then refused by the check', '', 'The site\'s value broke a rule the check holds, so the draft does not use it. Decide what the brand should do instead.', '', '| Setting | Site value | Now | Why |', '|---|---|---|---|');
    for (const r of brand.reverted) lines.push(`| \`${r.name}\` | \`${cell(r.value)}\` | \`${cell(r.now)}\` | ${cell(r.problem)} |`);
    lines.push('');
  }

  if (brand.fonts.length > 0) {
    lines.push('### Fonts', '');
    for (const f of brand.fonts) {
      if (f.refused !== undefined) lines.push(`- "${f.family}" cannot be registered: ${f.refused}. Register the font under its real family and name it in the brand.`);
      else if (f.loadedBySite) lines.push(`- "${f.family}" is loaded by the site, so \`brand/assets/${f.name}.json\` registers it with \`"loaded": "site"\` and no files. Its licence is not known: write it in before release. If the site's font loader sets a variable for it, add \`"variable"\`.`);
      else lines.push(`- "${f.family}" is not loaded by the site, so it is a system font and looks different on each device. Register it with its files, or pick a registered font.`);
    }
    lines.push('');
  }

  lines.push('## Values with no setting', '');
  lines.push('Nothing below was typed into the brand. Each is a value the site uses that no setting of the draft holds. Name it as a setting, map it to an existing one, or drop it from the design. Full lists, with every use, are in `styles.json`.', '');
  const unmatched = brand.unmatched;
  if (unmatched.length === 0) lines.push('None.', '');
  const categories = [...new Set(unmatched.map(u => u.category))];
  for (const category of categories) {
    const rows = unmatched.filter(u => u.category === category);
    lines.push(`### ${category[0]?.toUpperCase()}${category.slice(1)} (${rows.length})`, '', '| Value | Uses | Example | Close to |', '|---|---|---|---|');
    for (const u of rows.slice(0, LIMIT)) lines.push(`| \`${cell(u.value)}\` | ${u.count} | ${u.examples[0] === undefined ? '' : `\`${cell(u.examples[0])}\``} | ${u.near === undefined ? '' : `\`${u.near}\``} |`);
    if (rows.length > LIMIT) lines.push(`| and ${rows.length - LIMIT} more | | | |`);
    lines.push('');
  }

  lines.push('## Hover and focus', '');
  if (styles.states.length === 0) lines.push('No link, button or card changed its look under the pointer or on focus.', '');
  else {
    lines.push('What changes from rest, for links, buttons and cards. A card that lifts, a hover fill on an action-coloured button and a card\'s hover shadow and edge are fitted to settings above; the rest is for judgement.', '');
    lines.push('| Kind | Example | Width | On hover | On focus |', '|---|---|---|---|---|');
    const seen = new Set<string>();
    for (const s of styles.states) {
      const describe = (c: Readonly<Record<string, readonly [string, string]>> | undefined): string =>
        c === undefined || Object.keys(c).length === 0 ? '' : Object.entries(c).map(([p, [a, b]]) => `${p}: \`${cell(a)}\` to \`${cell(b)}\``).join('; ');
      const row = `| ${s.kind} | \`${cell(s.selector)}\` | ${s.width} | ${describe(s.hover)} | ${describe(s.focus)} |`;
      const key = `${s.kind}|${describe(s.hover)}|${describe(s.focus)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(row);
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}
