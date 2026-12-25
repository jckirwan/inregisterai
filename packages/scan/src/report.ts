import { COPY_THRESHOLD } from './copies.ts';
import { NEAR_IDENTICAL_DISTANCE } from './colour.ts';
import type { Messages } from './config.ts';
import { FINDING_KINDS } from './types.ts';
import type { ButtonSeen, CoverageNote, FindingKind, ScanDetail } from './types.ts';

/** One line of the definition's own check, as the definition checker reports it. */
export interface CheckLine {
  readonly code: string;
  readonly severity: string;
  readonly message: string;
  readonly where: string;
  readonly fix?: string;
}

/** How the report's masthead looks. A preset supplies it. With none, the report is plain. */
export interface ReportBrand {
  /** Added to the page title, as in `Health report: src | <title>`. */
  readonly title: string;
  /** Trusted HTML for the left of the masthead. A plain "Drift scan" when left out. */
  readonly masthead?: string;
  /** Colours and fonts to draw the report in, such as those of the codebase that was scanned. */
  readonly theme?: ReportTheme;
}

/** Each value is a CSS colour or font list. Any left out keep the report's own. */
export interface ReportTheme {
  /** Shared things, meters and links. Must read on white. */
  readonly primary?: string;
  /** Body text and the masthead. Must be dark. */
  readonly ink?: string;
  /** Small marks, and things built by hand. */
  readonly accent?: string;
  /** The page behind the panels. Must be light. */
  readonly paper?: string;
  readonly headingFont?: string;
  readonly bodyFont?: string;
}

/** The words the report uses for the shared list and the places drift should move to. */
interface ReportWords {
  readonly shared: string;
  readonly sharedCapital: string;
  readonly oneButton: string;
  readonly theButton: string;
  readonly sharedPieces: string;
  readonly nothingFits: string;
  readonly addToShared: string;
  readonly colourHome: string;
  readonly colourGroup: string;
  readonly callHome: string;
  readonly wordsHome: string;
  readonly sharedReplace: string;
  readonly countsAsShared: string;
}

const REPORT_WORDS: Readonly<Record<Messages, ReportWords>> = {
  inregister: {
    shared: 'the shared list',
    sharedCapital: 'The shared list',
    oneButton: 'The shared list has one button.',
    theButton: 'the button block',
    sharedPieces: 'blocks and composites from the shared list',
    nothingFits: 'Where the list has nothing that fits, add it to the list first.',
    addToShared: 'add it to the shared list',
    colourHome: 'brand settings',
    colourGroup: 'Each group could be a single brand setting.',
    callHome: 'the contract layer',
    wordsHome: 'the words files',
    sharedReplace: 'blocks replace',
    countsAsShared: 'one of the shared blocks or the page renderer',
  },
  generic: {
    shared: 'your component library',
    sharedCapital: 'Your component library',
    oneButton: 'One shared button would do the job of all of them.',
    theButton: 'one shared button',
    sharedPieces: 'components from your component library',
    nothingFits: 'Where it has nothing that fits, add it there first.',
    addToShared: 'add it to your component library',
    colourHome: 'tokens',
    colourGroup: 'Each group could be a single token.',
    callHome: 'your API layer',
    wordsHome: 'your translation files',
    sharedReplace: 'shared components replace',
    countsAsShared: 'a component imported from your component library',
  },
};

/** The theme as CSS that overrides the report's own colours and fonts. Values are checked before they reach here. */
function themeStyle(theme: ReportTheme | undefined): string {
  if (theme === undefined) return '';
  const pairs: [string, string | undefined][] = [
    ['--cobalt', theme.primary],
    ['--ink', theme.ink],
    ['--marigold', theme.accent],
    ['--paper', theme.paper],
    ['--heading', theme.headingFont],
    ['--body', theme.bodyFont],
  ];
  const set = pairs.filter((pair): pair is [string, string] => pair[1] !== undefined && !/[<>{};]/.test(pair[1]));
  return set.length === 0 ? '' : `\n<style>:root { ${set.map(([name, value]) => `${name}:${value};`).join(' ')} }</style>`;
}

export interface ReportExtras {
  /** Which words to use. The `inregister` set when left out. */
  readonly messages?: Messages;
  readonly brand?: ReportBrand;
  /** Trusted HTML for one quiet line at the foot of the page, such as which tool made the report. */
  readonly credit?: string;
  /** The date to print on the report, already written out. */
  readonly generatedOn: string;
  /** The definition's own check result. Left out when the check is not available. */
  readonly check?: { readonly definition: string; readonly lines: readonly CheckLine[] };
  /** Findings by folder, most first. Left out, or empty, shows no table. */
  readonly folders?: readonly FolderRow[];
}

/** One row of the findings-by-folder table. */
export interface FolderRow {
  readonly folder: string;
  readonly counts: Readonly<Record<FindingKind, number>>;
  readonly total: number;
}

const FOLDER_HEADS: Readonly<Record<FindingKind, string>> = {
  'hand-rolled-control': 'Controls',
  'typed-in-colour': 'Colours',
  'typed-in-words': 'Words',
  'hand-written-call': 'Calls',
  'likely-copy': 'Copies',
  'accessibility-gap': 'Access',
  overrides: 'Overrides',
  'hand-rolled-overlay': 'Overlays',
  'hand-rolled-behaviour': 'Keys',
  'local-ui-state': 'Local',
  'hand-formatted-value': 'Formats',
};

function folderSection(extras: ReportExtras): string {
  const rows = extras.folders ?? [];
  if (rows.length === 0) return '';
  return `<section class="panel" aria-labelledby="folders-title">
    <p class="kicker">Folders</p>
    <h2 id="folders-title">Findings by folder</h2>
    <div class="folders-scroll" role="region" aria-labelledby="folders-title" tabindex="0">
    <table class="folders">
      <caption class="sr">Findings by folder and kind, most first</caption>
      <thead><tr><th scope="col">Folder</th>${FINDING_KINDS.map(kind => `<th scope="col">${FOLDER_HEADS[kind]}</th>`).join('')}<th scope="col">Total</th></tr></thead>
      <tbody>
${rows.map(row => `        <tr><th scope="row">${esc(row.folder)}</th>${FINDING_KINDS.map(kind => `<td>${row.counts[kind]}</td>`).join('')}<td>${row.total}</td></tr>`).join('\n')}
      </tbody>
    </table>
    </div>
  </section>`;
}

/** Which files were read, and above all which were not understood. Left out when one ecosystem was read cleanly. */
function coverageSection(detail: ScanDetail): string {
  const { read, lowConfidence, skipped } = detail.coverage;
  if (lowConfidence.length === 0 && skipped.length === 0 && read.length <= 1) return '';
  const notes = (items: readonly CoverageNote[]): string =>
    `<ul>${items.map(item => `<li><strong>${esc(item.file)}</strong> (${esc(item.ecosystem)}): ${esc(item.reason)}</li>`).join('')}</ul>`;
  const lede =
    lowConfidence.length + skipped.length === 0
      ? 'Every file was read and understood.'
      : 'A count of zero in these files does not mean there is nothing to find. The scan did not understand them fully.';
  return `<section class="panel" aria-labelledby="coverage-title">
    <p class="kicker">Coverage</p>
    <h2 id="coverage-title">${plural(detail.filesRead, 'file', 'files')} read in ${plural(read.length, 'ecosystem', 'ecosystems')}</h2>
    <p class="lede">${lede}</p>
    <table class="folders">
      <caption class="sr">Files read, by ecosystem</caption>
      <thead><tr><th scope="col">Ecosystem</th><th scope="col">Files</th></tr></thead>
      <tbody>
${read.map(row => `        <tr><th scope="row">${esc(row.ecosystem)}</th><td>${row.files}</td></tr>`).join('\n')}
      </tbody>
    </table>
    ${lowConfidence.length === 0 ? '' : `<h3>${plural(lowConfidence.length, 'file', 'files')} read with low confidence</h3>${notes(lowConfidence)}`}
    ${skipped.length === 0 ? '' : `<h3>${plural(skipped.length, 'file', 'files')} not read</h3>${notes(skipped)}`}
  </section>`;
}

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function percent(share: number): string {
  const value = share * 100;
  return value > 0 && value < 1 ? '<1' : String(Math.round(value));
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Only these properties are copied onto a drawn button, and only when the value is plain CSS. */
const DRAWN_PROPERTIES = [
  'background', 'background-color', 'color', 'border', 'border-color', 'border-width', 'border-style', 'border-radius',
  'padding', 'font-size', 'font-weight', 'text-transform', 'letter-spacing', 'text-decoration', 'box-shadow',
];

function drawnStyle(button: ButtonSeen): string {
  const parts: string[] = [];
  for (const property of DRAWN_PROPERTIES) {
    const value = button.style[property];
    if (value === undefined || value === '') continue;
    if (!/^[#\w\s%.,()/+-]+$/.test(value) || /url\(|var\(|expression/i.test(value)) continue;
    parts.push(`${property}:${value}`);
  }
  return parts.join(';');
}

function buttonStrip(buttons: readonly ButtonSeen[], words: ReportWords): string {
  if (buttons.length === 0) return '';
  const items = buttons
    .map(button => {
      const native = button.how.startsWith('<button') || button.how.startsWith('<input');
      const label = button.label === '' ? 'no words' : button.label;
      return `<li class="specimen">
        <div class="specimen-stage"><span class="drawn ${native ? 'drawn-native' : 'drawn-plain'}" style="${esc(drawnStyle(button))}">${esc(label)}</span></div>
        <p class="specimen-how">${esc(button.how)}</p>
        <p class="specimen-file">${esc(button.file)}:${button.line}</p>
      </li>`;
    })
    .join('\n');
  return `<section class="panel" aria-labelledby="buttons-title">
    <p class="kicker">The picture</p>
    <h2 id="buttons-title">${plural(buttons.length, 'button', 'buttons')} built by hand</h2>
    <p class="lede">Each one was written on its own. This is how each would look, drawn from the styles the scanner could read. ${words.oneButton}</p>
    <ul class="strip">${items}</ul>
  </section>`;
}

function colourSection(detail: ScanDetail, words: ReportWords): string {
  if (detail.colourGroups.length === 0) return '';
  const swatch = (value: string, count: number): string =>
    `<li class="swatch"><span class="chip" style="background:${esc(value)}"></span><span class="swatch-value">${esc(value)}</span><span class="swatch-count">typed ${count === 1 ? 'once' : `${count} times`}</span></li>`;
  const near = detail.colourGroups.filter(group => group.members.length > 1).sort((a, b) => b.members.length - a.members.length);
  const alone = detail.colourGroups.filter(group => group.members.length === 1);
  const nearHtml = near
    .map(
      group => `<div class="colour-group">
        <p class="group-title">${group.members.length} colours that are almost the same</p>
        <div class="band">${group.members.map(member => `<span style="background:${esc(member.value)}" title="${esc(member.value)}"></span>`).join('')}</div>
        <ul class="swatches">${group.members.map(member => swatch(member.value, member.count)).join('')}</ul>
      </div>`,
    )
    .join('\n');
  const aloneHtml =
    alone.length === 0
      ? ''
      : `<h3>Colours on their own</h3><ul class="swatches swatches-alone">${alone.map(group => group.members.map(member => swatch(member.value, member.count)).join('')).join('')}</ul>`;
  return `<section class="panel" aria-labelledby="colours-title">
    <p class="kicker">Colours</p>
    <h2 id="colours-title">${plural(detail.colours.distinct, 'colour', 'colours')} typed in</h2>
    <p class="lede">${plural(detail.colours.nearIdenticalGroups, 'group holds', 'groups hold')} colours so close that they were surely meant to be one. ${words.colourGroup}</p>
    <div class="colour-groups">${nearHtml}</div>
    ${aloneHtml}
  </section>`;
}

function copySection(detail: ScanDetail): string {
  if (detail.copies.length === 0) return '';
  const side = (item: { readonly file: string; readonly name: string | null }): string =>
    `<div class="copy-side"><strong>${esc(item.name ?? item.file.split('/').pop() ?? item.file)}</strong><span>${esc(item.file)}</span></div>`;
  const rows = detail.copies
    .map(
      pair => `<li class="copy">
        ${side(pair.a)}
        <div class="copy-meter"><span class="copy-number">${Math.round(pair.alike * 100)}%</span><span class="copy-word">alike</span><span class="meter"><span style="width:${Math.round(pair.alike * 100)}%"></span></span></div>
        ${side(pair.b)}
      </li>`,
    )
    .join('\n');
  return `<section class="panel" aria-labelledby="copies-title">
    <p class="kicker">Copies</p>
    <h2 id="copies-title">${plural(detail.copies.length, 'likely copy', 'likely copies')}</h2>
    <p class="lede">These pairs do the same job with small differences. Every change now has to be made in each copy.</p>
    <ul class="copies">${rows}</ul>
  </section>`;
}

function checkSection(extras: ReportExtras): string {
  const check = extras.check;
  if (check === undefined) return '';
  const errors = check.lines.filter(line => line.severity === 'error');
  const warnings = check.lines.filter(line => line.severity !== 'error');
  const list =
    check.lines.length === 0
      ? '<p class="lede">The definition passed its own check. Nothing to fix.</p>'
      : `<ul class="check-lines">${[...errors, ...warnings]
          .map(
            line => `<li class="check-line ${line.severity === 'error' ? 'is-error' : 'is-warning'}">
              <span class="tag">${line.severity === 'error' ? 'Error' : 'Warning'}</span>
              <div><p>${esc(line.message)}</p><p class="check-where">${esc(line.where)}${line.fix === undefined ? '' : ` &middot; ${esc(line.fix)}`}</p></div>
            </li>`,
          )
          .join('\n')}</ul>`;
  return `<section class="panel" aria-labelledby="check-title">
    <p class="kicker">The definition</p>
    <h2 id="check-title">The definition's own check: ${plural(errors.length, 'error', 'errors')}, ${plural(warnings.length, 'warning', 'warnings')}</h2>
    <p class="lede">This is the design system itself, in <code>${esc(check.definition)}</code>. It is checked on its own, apart from the app above.</p>
    ${list}
  </section>`;
}

function toDo(detail: ScanDetail, words: ReportWords): string {
  const steps: string[] = [];
  const counts = detail.counts;
  const otherControls = detail.builtByHand - detail.buttons.length;
  if (detail.buttons.length > 0) steps.push(`<strong>Replace the ${plural(detail.buttons.length, 'hand-built button', 'hand-built buttons')} with ${words.theButton}.</strong> One button, one look, one place to change it.`);
  if (otherControls > 0) steps.push(`<strong>Swap the other ${plural(otherControls, 'hand-built control or section', 'hand-built controls and sections')} for ${words.sharedPieces}.</strong> ${words.nothingFits}`);
  if (detail.copies.length > 0) steps.push(`<strong>Fold each likely copy into one composite.</strong> Keep the best version, ${words.addToShared}, and use it everywhere.`);
  if (counts['typed-in-colour'] > 0) steps.push(`<strong>Swap typed-in colours for ${words.colourHome}.</strong> Start with the ${plural(detail.colours.nearIdenticalGroups, 'group', 'groups')} of near-identical colours.`);
  if (counts['hand-written-call'] > 0) steps.push(`<strong>Send the ${plural(counts['hand-written-call'], 'hand-written backend call', 'hand-written backend calls')} through ${words.callHome}.</strong> Then no screen has to guess a field name.`);
  if (counts['typed-in-words'] > 0) steps.push(`<strong>Move the ${plural(counts['typed-in-words'], 'piece', 'pieces')} of typed-in words into ${words.wordsHome}.</strong> Then they can be translated and changed in one place.`);
  if (counts['accessibility-gap'] > 0) steps.push(`<strong>Close the ${plural(counts['accessibility-gap'], 'accessibility gap', 'accessibility gaps')}.</strong> Most of them go away when ${words.sharedReplace} hand-built controls.`);
  if (counts['overrides'] > 0) steps.push(`<strong>Move the ${plural(counts['overrides'], 'host override', 'host overrides')} to where ${counts['overrides'] === 1 ? 'it belongs' : 'they belong'}.</strong> Each finding says whether a setting on the use or the brand does the job. If one must stay, write it down in the settings file with its reason.`);
  steps.push(`<strong>Turn on the gate.</strong> Run the scan with <code>--fail-on</code> when code is saved, so new drift is blocked before it lands.`);
  return `<section class="panel panel-ink" aria-labelledby="todo-title">
    <p class="kicker">Next</p>
    <h2 id="todo-title">What to do</h2>
    <ol class="todo">${steps.map(step => `<li><span>${step}</span></li>`).join('\n')}</ol>
  </section>`;
}

const STYLES = `
:root { --cobalt:#2447F9; --ink:#111A33; --marigold:#FFB400; --paper:#F2F5FB; --white:#FFFFFF; --slate:#55607F; --mist:#C5CEE6;
  --heading:"Avenir Next Condensed","Avenir Next","Helvetica Neue","Arial Narrow",system-ui,sans-serif;
  --body:"Avenir Next","Helvetica Neue","Segoe UI",system-ui,sans-serif;
  --mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace; }
* { box-sizing:border-box; }
body { margin:0; background:var(--paper); color:var(--ink); font-family:var(--body); font-size:16px; line-height:1.5; }
h1,h2,h3 { font-family:var(--heading); font-weight:800; letter-spacing:-0.01em; line-height:1.02; margin:0; }
p { margin:0; }
code { font-family:var(--mono); font-size:0.88em; background:rgba(36,71,249,0.09); padding:1px 5px; border-radius:3px; }
.sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.wrap { max-width:1120px; margin:0 auto; padding:0 28px; }
.mast { background:var(--ink); color:var(--white); }
.mast .wrap { display:flex; justify-content:space-between; align-items:center; gap:24px; padding-top:22px; padding-bottom:22px; flex-wrap:wrap; }
.brand { display:flex; align-items:center; gap:12px; }
.brand svg { width:34px; height:34px; flex:none; }
.brand-name { font-family:var(--heading); font-weight:800; font-size:26px; letter-spacing:-0.01em; line-height:1; }
.brand-name b { color:var(--marigold); font-weight:800; }
.brand-line { font-size:11px; letter-spacing:0.14em; text-transform:uppercase; color:var(--mist); margin-top:4px; }
.mast-meta { text-align:right; font-size:13px; color:var(--mist); }
.mast-meta strong { display:block; color:var(--white); font-family:var(--heading); font-size:18px; letter-spacing:0.06em; text-transform:uppercase; }
.hero { background:var(--ink); color:var(--white); padding:28px 0 72px; position:relative; overflow:hidden; }
.hero::after { content:""; position:absolute; left:0; right:0; bottom:0; height:14px; background:repeating-linear-gradient(90deg,var(--cobalt) 0 56px,var(--marigold) 56px 70px); }
.hero .wrap { display:grid; grid-template-columns:auto 1fr; gap:48px; align-items:center; }
.hero-number { font-family:var(--heading); font-weight:800; font-size:clamp(120px,22vw,250px); line-height:0.82; letter-spacing:-0.04em; color:var(--white); text-shadow:9px 9px 0 var(--cobalt), -5px -4px 0 var(--marigold); padding:12px 14px 12px 6px; }
.hero-number small { font-size:0.42em; letter-spacing:0; margin-left:6px; }
.hero h1 { font-size:clamp(30px,4.2vw,50px); text-transform:uppercase; max-width:14em; }
.hero h1 em { font-style:normal; color:var(--marigold); }
.hero-sub { margin-top:16px; color:var(--mist); max-width:34em; font-size:17px; }
.split { margin-top:22px; display:flex; height:16px; background:var(--marigold); border-radius:2px; overflow:hidden; max-width:520px; }
.split span { background:var(--cobalt); min-width:2px; }
.split-key { margin-top:8px; display:flex; gap:20px; font-size:13px; color:var(--mist); }
.split-key i { display:inline-block; width:10px; height:10px; margin-right:6px; border-radius:1px; }
main.wrap { margin-top:-40px; position:relative; padding-bottom:64px; }
.counts { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }
.count { background:var(--white); border-top:10px solid var(--cobalt); border-radius:4px; padding:18px 20px 20px; box-shadow:0 1px 0 var(--mist); }
.count:nth-child(3n+2) { border-top-color:var(--marigold); }
.count:nth-child(3n) { border-top-color:var(--ink); }
.count-number { font-family:var(--heading); font-weight:800; font-size:72px; line-height:0.95; letter-spacing:-0.03em; }
.count-label { font-family:var(--heading); font-weight:800; font-size:20px; text-transform:uppercase; letter-spacing:0.02em; margin-top:6px; }
.count-note { color:var(--slate); font-size:14px; margin-top:4px; }
.panel { background:var(--white); border-radius:4px; padding:36px 36px 40px; margin-top:28px; box-shadow:0 1px 0 var(--mist); }
.panel h2 { font-size:clamp(32px,4vw,46px); text-transform:uppercase; }
.panel h3 { font-size:20px; text-transform:uppercase; letter-spacing:0.03em; margin:32px 0 12px; }
.kicker { font-size:12px; letter-spacing:0.16em; text-transform:uppercase; color:var(--cobalt); font-weight:700; margin-bottom:8px; }
.kicker::before { content:""; display:inline-block; width:22px; height:4px; background:var(--marigold); margin-right:10px; vertical-align:middle; }
.lede { color:var(--slate); max-width:46em; margin-top:10px; font-size:17px; }
.strip { list-style:none; margin:26px 0 0; padding:0; display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:12px; }
.specimen { border:1px solid var(--mist); border-radius:4px; overflow:hidden; background:var(--white); }
.specimen-stage { height:104px; display:flex; align-items:center; justify-content:center; padding:10px; background:var(--paper); background-image:radial-gradient(var(--mist) 1px,transparent 1px); background-size:12px 12px; overflow:hidden; }
.drawn { display:inline-block; font-family:-apple-system,"Segoe UI",Roboto,sans-serif; font-size:13px; line-height:1.3; white-space:nowrap; max-width:100%; overflow:hidden; text-overflow:ellipsis; }
.drawn-native { background:#efefef; color:#000; border:2px outset #767676; padding:1px 6px; border-radius:2px; }
.drawn-plain { color:#222; }
.specimen-how { font-size:13px; font-weight:600; padding:10px 12px 0; }
.specimen-file { font-family:var(--mono); font-size:11px; color:var(--slate); padding:2px 12px 12px; overflow-wrap:anywhere; }
.colour-groups { display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:14px; margin-top:24px; }
.colour-group { border:1px solid var(--mist); border-radius:4px; padding:14px 16px 16px; }
.group-title { font-family:var(--heading); font-weight:800; text-transform:uppercase; letter-spacing:0.03em; font-size:18px; }
.band { display:flex; height:44px; margin-top:8px; border-radius:3px; overflow:hidden; box-shadow:inset 0 0 0 1px rgba(17,26,51,0.14); }
.band span { flex:1; }
.swatches { list-style:none; margin:10px 0 0; padding:0; display:flex; flex-wrap:wrap; gap:8px 18px; }
.swatch { display:grid; grid-template-columns:auto auto; column-gap:8px; align-items:center; font-size:12px; }
.chip { grid-row:span 2; width:26px; height:26px; border-radius:50%; box-shadow:inset 0 0 0 1px rgba(17,26,51,0.18); }
.swatch-value { font-family:var(--mono); }
.swatch-count { color:var(--slate); font-size:11px; }
.swatches-alone { gap:12px 22px; }
.folders-scroll { overflow-x:auto; }
.folders { width:100%; border-collapse:collapse; margin-top:20px; font-size:15px; }
.folders th, .folders td { padding:8px 10px; border-top:1px solid var(--mist); text-align:right; font-variant-numeric:tabular-nums; }
.folders th[scope="row"], .folders thead th:first-child { text-align:left; font-family:var(--mono); }
.folders thead th { font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:var(--slate); border-top:0; }
.copies { list-style:none; margin:24px 0 0; padding:0; }
.copy { display:grid; grid-template-columns:1fr 200px 1fr; gap:20px; align-items:center; padding:16px 0; border-top:1px solid var(--mist); }
.copy:last-child { border-bottom:1px solid var(--mist); }
.copy-side strong { display:block; font-family:var(--heading); font-weight:800; font-size:24px; }
.copy-side span { font-family:var(--mono); font-size:12px; color:var(--slate); overflow-wrap:anywhere; }
.copy-side:last-child { text-align:right; }
.copy-meter { text-align:center; }
.copy-number { font-family:var(--heading); font-weight:800; font-size:40px; line-height:1; color:var(--cobalt); }
.copy-word { font-size:12px; text-transform:uppercase; letter-spacing:0.12em; color:var(--slate); margin-left:6px; }
.meter { display:block; height:8px; background:var(--paper); border-radius:2px; margin-top:8px; overflow:hidden; }
.meter span { display:block; height:100%; background:var(--cobalt); }
.check-lines { list-style:none; margin:22px 0 0; padding:0; }
.check-line { display:grid; grid-template-columns:86px 1fr; gap:14px; padding:12px 0; border-top:1px solid var(--mist); }
.tag { font-family:var(--heading); font-weight:800; text-transform:uppercase; letter-spacing:0.06em; font-size:13px; padding:3px 8px; border-radius:2px; align-self:start; text-align:center; }
.is-error .tag { background:var(--ink); color:var(--white); }
.is-warning .tag { background:var(--marigold); color:var(--ink); }
.check-where { color:var(--slate); font-size:13px; margin-top:2px; overflow-wrap:anywhere; }
.panel-ink { background:var(--cobalt); color:var(--white); }
.panel-ink .kicker { color:var(--white); }
.panel-ink code { background:rgba(255,255,255,0.18); }
.todo { margin:22px 0 0; padding:0; list-style:none; counter-reset:step; }
.todo li { counter-increment:step; display:grid; grid-template-columns:64px 1fr; align-items:baseline; padding:14px 0; border-top:1px solid rgba(255,255,255,0.28); font-size:17px; }
.todo li::before { content:counter(step); font-family:var(--heading); font-weight:800; font-size:40px; line-height:0.9; color:var(--marigold); }
.foot { color:var(--slate); font-size:13px; margin-top:28px; max-width:60em; }
.foot h2 { font-size:16px; text-transform:uppercase; letter-spacing:0.06em; color:var(--ink); margin-bottom:6px; }
.foot p + p { margin-top:6px; }
@media (max-width:820px) { .hero .wrap { grid-template-columns:1fr; gap:20px; } .counts { grid-template-columns:1fr 1fr; } .copy { grid-template-columns:1fr; gap:8px; } .copy-side:last-child { text-align:left; } .copy-meter { text-align:left; } .panel { padding:24px 20px 28px; } }
@media (max-width:520px) { .counts { grid-template-columns:1fr; } }
@media print { .panel, .count { break-inside:avoid; } }
`;

const PLAIN_MASTHEAD = '<div class="brand"><div><div class="brand-name">Drift scan</div></div></div>';

/** Writes the health report as one self-contained HTML page. It asks the network for nothing. */
export function renderReport(detail: ScanDetail, extras: ReportExtras): string {
  const words = REPORT_WORDS[extras.messages ?? 'inregister'];
  const theme = extras.brand?.theme;
  const counts = detail.counts;
  const onScreen = detail.sharedUses + detail.builtByHand;
  const share = percent(detail.fromSharedList);
  const tiles: readonly (readonly [number, string, string])[] = [
    [counts['hand-rolled-control'], 'Controls built by hand', `${plural(detail.buttons.length, 'is a button', 'of them are buttons')}. The rest are inputs, headings, cards, forms and tables.`],
    [detail.colours.distinct, 'Colours typed in', `Typed ${plural(counts['typed-in-colour'], 'time', 'times')} in all. ${plural(detail.colours.nearIdenticalGroups, 'group is', 'groups are')} near-identical.`],
    [counts['typed-in-words'], 'Words typed in', 'Pieces of text written straight into the screen, in one language.'],
    [counts['hand-written-call'], 'Backend calls written by hand', 'Each one guesses the address and the field names for itself.'],
    [counts['likely-copy'], 'Likely copies', 'Pairs of sections that do the same job with small differences.'],
    [counts['accessibility-gap'], 'Accessibility gaps', 'Inputs with no label, clicks a keyboard cannot reach, images with no description.'],
    [counts['overrides'], 'Host overrides', `Site styles that restyle a shared piece or set a brand setting from outside${detail.allowedOverrides === undefined ? '' : `. ${plural(detail.allowedOverrides.length, 'more is', 'more are')} kept on purpose`}.`],
  ];
  const summary =
    onScreen === 0
      ? 'No controls or sections were found on screen.'
      : `The scan found ${plural(onScreen, 'control or section', 'controls and sections')} on screen. ${detail.sharedUses === 0 ? 'None use' : `${detail.sharedUses} ${detail.sharedUses === 1 ? 'uses' : 'use'}`} ${words.shared}. ${detail.builtByHand === 1 ? '1 was' : `${detail.builtByHand} were`} built by hand.`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Health report: ${esc(detail.folder)} | ${esc(extras.brand?.title ?? 'Drift scan')}</title>
<style>${STYLES}</style>${themeStyle(theme)}
</head>
<body>
<header>
  <div class="mast">
    <div class="wrap">
      ${extras.brand?.masthead ?? PLAIN_MASTHEAD}
      <div class="mast-meta"><strong>Health report</strong>${esc(detail.folder)} &middot; ${plural(detail.filesRead, 'file', 'files')} read &middot; ${esc(extras.generatedOn)}</div>
    </div>
  </div>
  <div class="hero">
    <div class="wrap">
      <div class="hero-number" aria-hidden="true">${share}<small>%</small></div>
      <div>
        <h1><span class="sr">${share}% </span>of what is on screen comes from <em>${words.shared}</em></h1>
        <p class="hero-sub">${summary}</p>
        <div class="split" role="img" aria-label="${share}% from ${words.shared}"><span style="width:${Math.round(detail.fromSharedList * 100)}%"></span></div>
        <div class="split-key"><span><i style="background:${esc(theme?.primary ?? '#2447F9')}"></i>From ${words.shared}</span><span><i style="background:${esc(theme?.accent ?? '#FFB400')}"></i>Built by hand</span></div>
      </div>
    </div>
  </div>
</header>
<main class="wrap">
  <ul class="counts">
    ${tiles.map(([number, label, note]) => `<li class="count"><div class="count-number">${number}</div><div class="count-label">${label}</div><p class="count-note">${note}</p></li>`).join('\n    ')}
  </ul>
  ${folderSection(extras)}${coverageSection(detail)}${detail.apiTools === undefined ? '' : `\n  <p class="lede">Ways of reaching a backend seen: ${esc(detail.apiTools.join(', '))}.</p>`}
  ${buttonStrip(detail.buttons, words)}
  ${colourSection(detail, words)}
  ${copySection(detail)}
  ${checkSection(extras)}
  ${toDo(detail, words)}
  <section class="foot" aria-labelledby="how-title">
    <h2 id="how-title">How the numbers are worked out</h2>
    <p>The scan reads the source files. It does not run the app. A control or section counts as coming from the shared list when the code uses ${words.countsAsShared}. It counts as built by hand when the code writes a raw button, input, heading, card, form or table.</p>
    <p>Two colours are near-identical when they sit within ${NEAR_IDENTICAL_DISTANCE} steps of each other on a standard scale of colour difference. A step of about 2 is the smallest change a person can see.</p>
    <p>Two pieces of code are a likely copy when ${Math.round(COPY_THRESHOLD * 100)}% or more of the smaller one's three-word runs of code also appear in the other, with quoted text left out.</p>
  </section>${extras.credit === undefined ? '' : `\n  <p class="credit" style="margin:24px 0 40px;font-size:13px;color:var(--slate)">${extras.credit}</p>`}
</main>
</body>
</html>
`;
}
