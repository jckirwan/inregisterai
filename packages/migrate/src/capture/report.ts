/**
 * details.md: everything capture.md sums up, to look things up in. It leads with the steps added to the scales, then
 * the gaps, because that is what a rebuild looks up first. Then the button kinds, the tap size, the sections, where
 * each brand setting came from, and hover and focus.
 */
import type { BrandDraft } from './brand-draft.ts';
import { CLEAR_MARGIN, CLEAR_SHARE } from './buttons.ts';
import { KIND_PREFIX } from './fit.ts';
import type { SectionsFile } from './run.ts';
import { toleranceWords } from './steps.ts';
import type { StylesFile } from './styles.ts';

const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const LIMIT = 40;
const code = (text: string): string => `\`${cell(text)}\``;

export function captureReport(input: { sections: SectionsFile; styles: StylesFile; brand: BrandDraft; folder: (path: string) => string }): string {
  const { sections, styles, brand } = input;
  const errors = brand.problems.filter(p => p.severity === 'error');
  const warnings = brand.problems.filter(p => p.severity === 'warning');
  const lines: string[] = [];
  lines.push(`# Capture of ${sections.url}: details`, '');
  lines.push(`Routes: ${sections.routes.map(r => `\`${r.route}\``).join(', ')}. Widths: ${styles.widths.join(', ')}px.`, '');
  lines.push(
    'Everything `capture.md` sums up. Look a value up here; read `capture.md` and `section-map.md` first.',
    '',
  );
  lines.push(errors.length === 0 ? `The check passes the draft: 0 errors, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.` : `The check still refuses the draft: ${errors.length} errors, ${warnings.length} warnings. Each is listed under Brand draft.`, '');

  // Steps first.
  lines.push('## Steps added to the scales', '');
  lines.push(
    'Every value the site uses that belongs to a scale is a step now. A rebuild names the step, such as `gap: 9`, and never types the value. Each step below is written into `brand/brands/scales.json` and set in `brand/brands/draft.css`, and the check passes them. Do not make a brand per part of the site to hold a value: add a step, as these are.',
    '',
  );
  lines.push(`Near values are one step: ${toleranceWords()}. The step takes the most used of them.`, '');
  if (brand.added.length === 0) lines.push('None. Every value that belongs to a scale is held by a step already.', '');
  else {
    lines.push('Each step is named and placed by its size: `<step>-plus` sits just above that step, `<step>-minus` just under it, and a scale of numbers grows at its top with the next number.', '');
    lines.push('| Scale | Step | Setting | Value | Uses | Folded in | Example |', '|---|---|---|---|---|---|---|');
    for (const a of brand.added) {
      const folded = a.members.slice(1).map(m => `${code(m.value)} (${m.count})`).join(', ');
      const where = a.how === 'filled' ? ' (was not set by the site)' : a.after === undefined ? '' : ` (after ${code(String(a.after))})`;
      lines.push(`| ${a.scale} | ${code(String(a.step))}${where} | ${code(a.setting)} | ${code(a.value)} | ${a.count} | ${folded} | ${a.examples[0] === undefined ? '' : code(a.examples[0])} |`);
    }
    lines.push('');
  }
  if (brand.near.length > 0) {
    lines.push('### Values a setting holds within the tolerance', '', 'Each of these is drawn with the setting beside it. They are written a little differently on the site, or were folded together.', '');
    lines.push('| Kind | Value | Uses | Setting | Folded in |', '|---|---|---|---|---|');
    for (const h of brand.near.slice(0, LIMIT)) lines.push(`| ${h.category} | ${code(h.value)} | ${h.count} | ${code(h.setting)} | ${h.members.slice(1).map(m => code(m.value)).join(', ')} |`);
    if (brand.near.length > LIMIT) lines.push(`| and ${brand.near.length - LIMIT} more | | | | |`);
    lines.push('');
  }

  // Then the gaps.
  lines.push('## Gaps: values that fit no scale', '');
  lines.push('Nothing below was typed into the brand. Each is a value the site uses that no setting holds and no scale can take. Map each to the nearest setting, or drop it from the design. Full lists, with every use, are in `styles.json`.', '');
  if (brand.gaps.length === 0) lines.push('None.', '');
  const categories = [...new Set(brand.gaps.map(g => g.category))];
  for (const category of categories) {
    const rows = brand.gaps.filter(g => g.category === category);
    const whys = [...new Set(rows.map(r => r.why))];
    lines.push(`### ${category[0]?.toUpperCase()}${category.slice(1)} (${rows.length})`, '');
    if (whys.length === 1) lines.push(whys[0] as string, '');
    lines.push(`| Value | Uses | Example | Nearest setting |${whys.length === 1 ? '' : ' Why |'}`, `|---|---|---|---|${whys.length === 1 ? '' : '---|'}`);
    for (const g of rows.slice(0, LIMIT)) lines.push(`| ${code(g.value)} | ${g.count} | ${g.examples[0] === undefined ? '' : code(g.examples[0])} | ${g.near === undefined ? '' : code(g.near)} |${whys.length === 1 ? '' : ` ${cell(g.why)} |`}`);
    if (rows.length > LIMIT) lines.push(`| and ${rows.length - LIMIT} more | | | |${whys.length === 1 ? '' : ' |'}`);
    lines.push('');
  }

  // Button kinds.
  const kinds = brand.buttons;
  lines.push('## Button kinds', '');
  if (kinds.buttons.length === 0) lines.push('No buttons or button-like links were found.', '');
  else {
    lines.push(
      `Each button and button-like link was sorted into a kind from its markup (element, type, class names, data attributes, words), its computed styles (fill, edge, colour, weight) and the screenshot (its contrast with what is behind it, and how prominent it is beside the other buttons on its page). Each piece of evidence gives points to one kind. A kind is given when it leads the next by at least ${CLEAR_MARGIN} points and holds at least ${Math.round(CLEAR_SHARE * 100)}% of all points; otherwise the button is listed as not classified. The most frequent look of each kind sets that kind's brand settings. In a rebuild, a button takes its kind as its \`emphasis\` step.`,
      '',
    );
    lines.push('| Kind | Buttons | Settings | Most frequent look | Evidence seen most |', '|---|---|---|---|---|');
    for (const k of kinds.kinds) {
      const look = k.look === undefined ? '' : `fill ${code(k.look.fill)}, words ${code(k.look.text)}, edge ${code(k.look.edge)} (${k.lookCount} of ${k.count})${k.look.bare ? ', drawn as words alone' : ''}`;
      lines.push(`| ${k.kind} | ${k.count} | ${k.count === 0 ? 'not seen; the base brand\'s' : `${code(`${KIND_PREFIX[k.kind]}-*`)}${k.kind === 'quiet' && k.look?.bare === true ? ` and ${code('--button-bare-*')}` : ''}`} | ${look} | ${cell(k.evidence.slice(0, 3).join('; '))} |`);
    }
    lines.push('');
    if (kinds.unclassified.length > 0) {
      lines.push(`### Not classified (${kinds.unclassified.length})`, '', 'The evidence for these does not clearly favour one kind. Choose each one\'s emphasis step by eye.', '');
      lines.push('| Route | Button | Words | Most likely | Points | Evidence |', '|---|---|---|---|---|---|');
      for (const b of kinds.unclassified) lines.push(`| ${code(b.route)} | ${code(b.selector)} | ${cell(b.words)} | ${b.best} (${Math.round(b.confidence * 100)}%) | ${Object.entries(b.points).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(', ')} | ${cell(b.evidence.join('; '))} |`);
      lines.push('');
    }
    lines.push('### Every button', '', '| Route | Button | Words | Kind | Share of points | Evidence |', '|---|---|---|---|---|---|');
    for (const b of kinds.buttons.slice(0, LIMIT * 2)) lines.push(`| ${code(b.route)} | ${code(b.selector)} | ${cell(b.words)} | ${b.kind ?? 'not classified'} | ${Math.round(b.confidence * 100)}% | ${cell(b.evidence.join('; '))} |`);
    if (kinds.buttons.length > LIMIT * 2) lines.push(`| and ${kinds.buttons.length - LIMIT * 2} more | | | | | |`);
    lines.push('');
  }

  // Tap size.
  lines.push('## Tap size', '');
  const tap = brand.tap;
  const tapSetting = brand.settings.find(s => s.name === '--tap-min');
  if (tap === undefined) lines.push('No buttons or fields were found, so `--tap-min` keeps the base brand\'s value.', '');
  else {
    lines.push(`\`--tap-min\` is ${tapSetting?.value ?? `${tap.value}px`}: ${tap.from}. It is never taken from the smallest control, and never under the least size the check allows.`, '');
    lines.push('| Height | Buttons and fields |', '|---|---|');
    for (const h of tap.heights.slice(0, 8)) lines.push(`| ${h.height}px | ${h.count} |`);
    lines.push('', `Tick boxes, dots, sliders and text areas are left out: each is drawn by its own block.`, '');
    if (tap.textOnly > 0)
      lines.push(
        `${tap.textOnly} button${tap.textOnly === 1 ? ' drawn as words alone was' : 's drawn as words alone were'} left out too: no fill, no edge, and no taller than ${tap.textOnly === 1 ? 'its' : 'their'} line. Each counts as a quiet button, but is as tall as its words, not as a control, so it does not set the tap size.`,
        '',
      );
    if (tap.exceptions.length === 0) lines.push('No control is clearly smaller than the tap size.', '');
    else {
      lines.push(
        `### Smaller than the tap size (${tap.exceptions.length})`,
        '',
        'These controls are clearly smaller than the tap size. Do not lower the brand\'s tap size for them. Each would take the per-use tap step on that one use, set by the page or composition, when that step is ready; until then it is drawn at the tap size.',
        '',
        '| Route | Selector | Kind | Height |',
        '|---|---|---|---|',
      );
      for (const e of tap.exceptions.slice(0, LIMIT)) lines.push(`| ${code(e.route)} | ${code(e.selector)} | ${e.kind} | ${e.height}px |`);
      if (tap.exceptions.length > LIMIT) lines.push(`| and ${tap.exceptions.length - LIMIT} more | | | |`);
      lines.push('');
    }
  }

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
  table('added', 'Steps', 'Each is a step listed under Steps added to the scales.');
  table('follows', 'Following another setting', 'Each points at another setting, so it moves when that one does.');
  table('base', 'Not seen on the site', 'The capture found nothing these settings draw, so they hold the base brand\'s value. Set each one by eye, or leave it if the site never draws that part.');

  if (brand.ordered.length > 0) {
    lines.push(
      '### Moved to keep a scale in order',
      '',
      'A measured value came out under a step before it on a scale whose steps must not shrink. A step the site did not set moved to fit; where the site set both, the later value gave way.',
      '',
      '| Setting | Scale | Was | Now | How | Why |',
      '|---|---|---|---|---|---|',
    );
    for (const o of brand.ordered) lines.push(`| \`${o.name}\` | ${o.scale} | \`${cell(o.was)}\` | \`${cell(o.now)}\` | ${o.how} | ${cell(o.why)} |`);
    lines.push('');
  }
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
