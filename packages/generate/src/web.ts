import { COARSE_TAP, coarseStylesheet } from './coarse.ts';
import { contrastStylesheet, darkStylesheet } from './sides.ts';
import type { BlockWriter } from './sides.ts';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKPOINT_NAMES, HELPER_FILES, SHIPPED_HELPERS, movesScreens, screenWidths, withScreens, borderImage, FONT_FAMILY, FONT_SYNTHESIS, aliasOwners, piecesOf, planOf, STRETCH_KEYWORDS, brandFont, brandIconSet, drawableTargets, elementExport, fallbackFace, findIcon, firstFamily, fontMetrics, iconsUsed, isPage, isSafeFace, printDefault, knownTargets, letsAreaThrough, measuredFace, ownValue, readCode, resolveToken, splitIconName, stepSetting, storedFaces, usedNames, variantKey } from '@inregister/definition';
import type { Definition, FontAsset, IconNode, Owner, PieceIndex, Tokens, Scale } from '@inregister/definition';
import type { SharedList } from './find.ts';
import { borderPicture, imageFiles, imageRules, imageSettings, webImages } from './images.ts';
import { BLOCKS_LAYER, inBlocksLayer } from './layer.ts';
import type { WebImages } from './images.ts';
import { codeOf, fixedBundle, leftOutByMistake, neverWritten, reach, settingsGiven, trimStylesheet } from './fixed.ts';
import type { ClassNeeds, Reach } from './fixed.ts';
import { drawMixes, siteMixes } from './fixed-mixes.ts';
import { behaviourForPages, cardForPages, each, formatterForPages, helperForPages } from './for-pages.ts';
import { GENERATED_NOTE, type OutputFile } from './index.ts';
import { jsxTypes } from './jsx.ts';
import { plainScript } from './plain-script.ts';
import { printStylesheet } from './print.ts';

/**
 * The name a brand setting is written under in the generated stylesheet. A `--font-*` setting is written as `--ir-font-*`,
 * so it never meets a site's own font variables: `--font-body` and `--font-display` are what most framework font loaders
 * name theirs. A brand file still writes `--font-body`; only the stylesheet, and the blocks that read it, use the prefix.
 */
/** A property reads a setting by its name. A value that is already a var(...) is left as it is, so it is never wrapped twice. */
function readOf(value: string): string {
  return value.startsWith('var(') || value.startsWith('calc(') ? value : `var(${webSettingName(value)})`;
}

export function webSettingName(name: string): string {
  return name.startsWith('--font-') ? `--ir-${name.slice(2)}` : name;
}

/**
 * Brand settings the registry reads when it writes the stylesheet, not the page while it runs (#151). Setting one on a page
 * changes nothing: `--icon-set` picks which set's icons are shown, `--font-synthesis` is written as `font-synthesis`,
 * `--letter-smoothing` as the two properties browsers have for it,
 * `--card-border-image` is written with the address of the image it names,
 * `--reason-place`, `--required-mark` and `--button-open-look` with its like are written as what the stylesheet reads for them, and
 * `--field-parts` and `--choice-row` are written as what their own rules read, and `--print-margin` is the page's `@page` margin. Every other setting is changed live under its live name (`webSettingName`).
 */
export const BUILT_SETTINGS: readonly string[] = ['--icon-set', '--font-synthesis', '--letter-smoothing', '--card-border-image', '--print-margin', '--reason-place', '--required-mark', '--tap-min-coarse', '--field-parts', '--choice-row', '--button-tone-hover', '--button-open-look', '--button-secondary-open-look', '--button-quiet-open-look', '--button-danger-open-look', '--button-success-open-look', '--button-warning-open-look', '--button-bare-open-look'];

/** A value as the generated stylesheet writes it: every `var(--font-*)` it reads is the prefixed name. */
export function webSettingValue(value: string): string {
  return value.replace(/var\(\s*--font-/g, 'var(--ir-font-');
}

/** Brand settings as the stylesheet writes them: every value's `var(--font-*)` is the prefixed name. A brand value reads only brand settings (IR503). */
function webTokens(tokens: Tokens): Record<string, string> {
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [name, webSettingValue(value)]));
}

/** A rule for a selector. Each name is written as the stylesheet names it; values are written as given. */
function block(selector: string, tokens: Tokens): string {
  const lines = Object.entries(tokens).map(([name, value]) => `  ${webSettingName(name)}: ${value};`);
  return `${selector} {\n${lines.join('\n')}\n}\n`;
}

/**
 * What a brand says about invented bold and italic: `font-synthesis` with the brand's value, or nothing. `auto`, the
 * default, writes nothing, so a site's own choice stands.
 */
function synthesis(definition: Definition, brand: string): Tokens {
  const value = setting(definition, brand, '--font-synthesis')?.trim();
  return value === undefined || value === 'auto' || !FONT_SYNTHESIS.test(value) ? {} : { 'font-synthesis': value };
}

/**
 * How a brand asks for its letters to be smoothed: two inherited properties on the brand's own rule, so nothing is written for
 * one element. `auto`, the default, writes nothing, so a site's own choice stands.
 */
function letterSmoothing(definition: Definition, brand: string): Tokens {
  return setting(definition, brand, '--letter-smoothing')?.trim() === 'antialiased' ? { '-webkit-font-smoothing': 'antialiased', '-moz-osx-font-smoothing': 'grayscale' } : {};
}

/**
 * Where a disabled button's reason sits (`--reason-place`), as the stylesheet reads it: how the reason is displayed, the room
 * after the button, and the width of a button that otherwise fills its place. Written for every brand, so a brand section
 * inside another has its own. With `request` in any brand (0120), each brand also says whether its reasons are shown on request.
 */
function reasonPlace(definition: Definition, brand: string): Tokens {
  const place = setting(definition, brand, '--reason-place')?.trim();
  const beside = place === 'beside';
  const request = place === 'request';
  return {
    ...(someOnRequest(definition)
      ? {
          // The line until the block turns it into the box, so nothing moves as a page wakes.
          '--ir-reason-request': request ? '1' : '0',
          '--ir-reason-line': request ? 'none' : 'block',
          '--ir-reason-radio': beside ? 'inline-block' : 'block',
        }
      : {}),
    '--ir-reason-display': request ? 'none' : beside ? 'inline-block' : 'block',
    '--ir-reason-gap': beside ? 'var(--space-2)' : '0px',
    '--ir-reason-width': beside ? 'auto' : '100%',
    // A typed field, whose block turns into a row that wraps.
    '--ir-reason-field': beside ? 'flex' : 'block',
    '--ir-reason-flow': beside ? 'row' : 'column',
    '--ir-reason-align': beside ? 'center' : 'normal',
    '--ir-reason-label': beside ? '100%' : 'auto',
    '--ir-reason-box': beside ? '1 1 var(--max-width-narrow)' : '0 1 auto',
  };
}

/** Whether any brand fits what is in a field's frame inside the frame. With none, the stylesheet has not one byte for it. */
function somePartsInside(definition: Definition): boolean {
  return definition.manifest.brands.some(id => setting(definition, id, '--field-parts')?.trim() === 'inside');
}

/**
 * The frame's two edges (`--field-parts: inside`), which each part in it gives up. Written for every brand once one asks, so a
 * brand section inside another has its own.
 */
function fieldParts(definition: Definition, brand: string): Tokens {
  if (!somePartsInside(definition)) return {};
  return { '--ir-field-cut': setting(definition, brand, '--field-parts')?.trim() === 'inside' ? 'calc(var(--field-border-width) * 2)' : 'initial' };
}

/**
 * A button and a part of a date in a field's frame: its own least height, or the field's without the edges, the less, and never
 * under 24px (0029). Where a brand does not ask, the edges are not set, the field's side of it is past anything, and the
 * button's own least height is what is left. A button in a window opened from the frame is not in it, and two buttons stacked
 * in a column keep their own height.
 */
function fieldPartsRules(definition: Definition): string {
  if (!somePartsInside(definition)) return '';
  const held = (own: string): string => `{min-block-size:max(24px,min(var(${own}),var(--field-height) - var(--ir-field-cut,-100vmax)))}`;
  const framed = ':where([data-ir-field-box]>[data-ir-affix]) button:not(dialog button,[popover] button,[endlook=column] button)';
  // Their room above and below goes where the edges are taken off, so that room never holds them taller than their words.
  const pads = (of: string, own: string): string => `${framed}.ir\\:${of}{padding-block:min(var(${own}),max(0px,0px - var(--ir-field-cut,-100vmax)))}\n`;
  return `${framed}.ir\\:min-h-ir-tap,[data-ir-parts] [data-ir-seg]${held('--tap-min')}\n${framed}.ir\\:min-h-ir-button${held('--button-height')}\n${pads('py-ir-2', '--space-2')}${pads('py-ir-button-y', '--button-padding-block')}${pads('py-ir-button-y-secondary', '--button-secondary-padding-block')}`;
}

/** Whether any brand draws the row of a tick or a switch as tall as its words. */
function someRowsOfWords(definition: Definition): boolean {
  return definition.manifest.brands.some(id => setting(definition, id, '--choice-row')?.trim() === 'words');
}

/** Written for every brand once one asks, so a brand section inside another has its own. */
function choiceRow(definition: Definition, brand: string): Tokens {
  if (!someRowsOfWords(definition)) return {};
  const words = setting(definition, brand, '--choice-row')?.trim() === 'words';
  return { '--ir-choice-row': words ? '0px' : 'initial', '--ir-choice-reach': words ? '""' : 'initial' };
}

/**
 * The row of a checkbox, a radio or a switch, drawn as a plain line: no least height, and an unseen part behind it that takes a
 * press within 24px of height (0029). Where a brand does not ask, neither value is set, so the row is the tap size as ever.
 */
function choiceRowRules(definition: Definition): string {
  if (!someRowsOfWords(definition)) return '';
  const row = ':is(ir-checkbox,ir-radio,ir-switch)>label.ir\\:min-h-ir-tap:not(.ir\\:ir-segments *,.ir\\:ir-pick-card,.ir\\:ir-pick-chip,.ir\\:ir-pick-swatch)';
  return `${row}{min-block-size:var(--ir-choice-row,var(--tap-min));position:relative;isolation:isolate}\n${row}::after{content:var(--ir-choice-reach,none);position:absolute;z-index:-1;inset-inline:0;inset-block:min(0px,50% - 12px)}\n`;
}

/** Whether any brand shows a disabled control's reason on request. With none, the stylesheet has not one byte for it. */
function someOnRequest(definition: Definition): boolean {
  return definition.manifest.brands.some(id => setting(definition, id, '--reason-place')?.trim() === 'request');
}

/**
 * A field's reason, and a disclosure's, are blocks by a class, so a brand that asks on request has to take them out of the line.
 * A radio keeps its line (0120). A note that is the box already, a popover, is left to the browser.
 */
const ON_REQUEST_RULES: readonly string[] = [
  ':is(ir-text-field,ir-text-area,ir-number-field,ir-date-field,ir-time-field,ir-select,ir-slider,ir-disclosure)>[data-ir-reason]:not([popover]){display:var(--ir-reason-line,block)}',
  'ir-radio>[data-ir-reason]:not([popover]){display:var(--ir-reason-radio,block)}',
];

/** The typed fields whose box can stand beside the reason it is off. */
const REASON_FIELDS = ':is(ir-text-field:not([expands],[labelplace=inside],[labelplace=raised]),ir-number-field,ir-date-field,ir-time-field,ir-text-area):not([labelplace=beside]):has(>[data-ir-reason]):not([hidden])';

/** The small words whose line height a brand sets: what names a field or is said about it, and what is on a button. */
const SMALL_WORDS = ':where(ir-field-label,ir-text-field,ir-text-area,ir-number-field,ir-date-field,ir-time-field,ir-select,ir-segment-field,ir-file-field)>label,:where(ir-segment-field)>span:where([role=alert]),:where(ir-rich-text-editor)>div:where(.ir\\:text-ir-size-small),span:where([data-ir-description]),:where(ir-field-hint,ir-field-error)>p,:where(ir-field-group>fieldset)>legend,span:where([data-ir-reason]),:where(ir-button,ir-toggle-button):where(:not([size]))>button,:where(ir-outside-link[look=button]:not([size]))>a';

/**
 * The line height of small words (`--small-leading`), written only when a brand sets it, so a brand that does not has not one
 * byte more. It weighs one element: more than a button's own reset, and less than a leading step on one block.
 */
function smallLeadingRules(definition: Definition): string {
  const set = definition.manifest.brands.some(id => (setting(definition, id, '--small-leading')?.trim() ?? 'initial') !== 'initial');
  return set ? `${SMALL_WORDS}{line-height:var(--small-leading,inherit)}\n` : '';
}

/** The selectors that hold a rule to the brands that ask for it: none where every brand does. */
function askedGates(definition: Definition, asks: (id: string) => boolean): string[] {
  const { brands, defaultBrand } = definition.manifest;
  const asking = brands.filter(asks);
  return asking.length === brands.length ? [''] : asking.map(id => `:where(${brandGates(defaultBrand, id).join(',')}) `);
}

/** A toned button keeps its tone under a pointer and pressed (`--button-tone-hover: tone`), on the fill it has at rest (0303). */
function toneHoverRules(definition: Definition): string {
  const tones = definition.scales['tone'];
  if (tones === undefined) return '';
  const held = ':is(:hover,:active):not([aria-disabled="true"])';
  return askedGates(definition, id => setting(definition, id, '--button-tone-hover')?.trim() === 'tone')
    .flatMap(gate =>
      ['secondary', 'quiet', 'text'].flatMap(kind =>
        tones.steps.map(String).map(step => `${gate}:is(.ir-frame-button,.ir\\:ir-frame-button).ir-emphasis-${kind}.ir-tone-${step}${held}{color:var(${webSettingName(stepSetting(tones, step))});background-color:var(--button-${kind}-surface);border-color:${kind === 'secondary' ? 'currentColor' : `var(--button-${kind}-border-color)`}}\n`),
      ),
    )
    .join('');
}

/** A box that is wrong and not ticked takes the brand's fill for it (`--tick-wrong-box-surface`). */
function wrongBoxRules(definition: Definition): string {
  return askedGates(definition, id => (setting(definition, id, '--tick-wrong-box-surface')?.trim() ?? 'initial') !== 'initial')
    .map(gate => `${gate}.ir\\:ir-tick-drawn[aria-invalid="true"]:not(:checked,[type="checkbox"]:indeterminate){background-color:var(--tick-wrong-box-surface)}\n`)
    .join('');
}

/** A chosen chip filled with a wash (`chosenwash`), in the wash's own words colour. */
function chosenWashRules(definition: Definition): string {
  const washes = definition.scales['wash'];
  if (washes === undefined || !writes(definition, 'chosenwash')) return '';
  return washes.steps
    .map(String)
    .filter(step => step !== 'clear')
    .map(step => {
      const fill = webSettingName(stepSetting(washes, step));
      return `.ir-chosenwash-${step}:has(>input:checked){background-color:var(${fill}${step === 'scrim' ? '-color' : ''});color:var(${fill}-text)}\n.ir-chosenwash-${step}:has(>input:checked)>*{color:inherit}\n`;
    })
    .join('');
}

/**
 * The chosen tab of an underlined row in a tone of its own (`chosentone`). It stands on the page, with no fill, where every tone
 * is held readable, and a dark area or a picked card keeps its own words.
 */
function chosenTabRules(definition: Definition): string {
  const tones = definition.scales['tone'];
  if (tones === undefined || !writes(definition, 'chosentone')) return '';
  return tones.steps
    .map(String)
    .map(step => `ir-row[look="tabs"][chosentone="${step}"]:where(:not(:is([style*="--pick-surface:"],.ir\\:ir-area,.ir\\:ir-chosen-card) *)){--ir-tab-line-fill:transparent;--ir-tab-words:var(${webSettingName(stepSetting(tones, step))})}\n`)
    .join('');
}

/**
 * The line height of a field's own label (`--label-leading`), written only when a brand sets it, after the rule for small words
 * and of its weight. A label in small words falls back to theirs, and one in the body size to what is round it.
 */
function labelLeadingRules(definition: Definition): string {
  if (!definition.manifest.brands.some(id => (setting(definition, id, '--label-leading')?.trim() ?? 'initial') !== 'initial')) return '';
  const label = ':where(ir-field-label,ir-text-field,ir-text-area,ir-number-field,ir-date-field,ir-time-field,ir-select,ir-segment-field,ir-colour-field,ir-gradient-field,ir-file-field,ir-rich-text-editor)>label,:where(ir-field-group>fieldset)>legend';
  const small = label.replace(/>(label|legend)/g, '>$1:where(.ir\\:text-ir-size-small)');
  return `${label}{line-height:var(--label-leading,inherit)}\n${small}{line-height:var(--label-leading,var(--small-leading,inherit))}\n`;
}

/**
 * The line height of a button's words (`--button-leading`), written only when a brand sets it. It weighs what the rule for small
 * words does and comes after it, and falls back to it, so a brand that leaves this one unset keeps what it had.
 */
function buttonLeadingRules(definition: Definition): string {
  if (!definition.manifest.brands.some(id => (setting(definition, id, '--button-leading')?.trim() ?? 'initial') !== 'initial')) return '';
  const words = (size: string): string => `:where(ir-button,ir-toggle-button):where(${size})>button:where(.ir-type-button,.ir\\:ir-type-button),:where(ir-outside-link[look=button]):where(${size})>a`;
  return `${words('[size]')}{line-height:var(--button-leading,inherit)}\n${words(':not([size])')}{line-height:var(--button-leading,var(--small-leading,inherit))}\n`;
}

/**
 * The room above and below a row of a side navigation (`--side-item-room-block`), written only when a brand sets it. A row is a
 * line of its words with that room, and 24px at the least. Where a brand leaves it unset the sum reads nothing, and each row
 * falls back to the height it had. A button of a brand that asks for larger targets by touch keeps them there. Every rule is found
 * by the link, the button or the heading itself.
 */
function sideRoomRules(definition: Definition): string {
  const asks = (name: string): boolean => definition.manifest.brands.some(id => (setting(definition, id, name)?.trim() ?? 'initial') !== 'initial');
  if (!asks('--side-item-room-block')) return '';
  const side = 'ir-region[look="side"][look]';
  const row = (least: string, room: string): string => `{min-height:var(--ir-side-row,var(${least}));padding-block:var(--side-item-room-block,${room})}`;
  const button = `${side} ir-button[emphasis="text"]:not([density],[tap],[reach],[padded],[fieldheight],[iconframe],[iconalone],[paddingblock],[paddinginline])>button${row('--tap-min', 'var(--space-2)')}`;
  return [
    `${side}{--ir-side-row:max(var(--ir-target-least),1lh + var(--side-item-room-block)*2)}`,
    `${side} :not([tap],[look=button])>a${row('--row-height', '0px')}`,
    `${side} :is(h1,h2,h3,h4,h5,h6)${row('--group-label-height', '0px')}`,
    asks('--tap-min-coarse') ? `@media not all and (pointer:coarse){${button}}` : button,
    '',
  ].join('\n');
}

/**
 * The letter spacing of small words (`--small-tracking`), written only when a brand sets it. It follows the class that makes
 * words small, whatever the atom, and weighs nothing, so a tracking step, a heading, a button and a tab keep their own. Code
 * keeps the spacing of its typeface. Each rule starts from one class or one element, so no other element is tried against it.
 */
function smallTrackingRules(definition: Definition): string {
  const set = (name: string): boolean => definition.manifest.brands.some(id => (setting(definition, id, name)?.trim() ?? 'initial') !== 'initial');
  const small = set('--small-tracking');
  const tiny = set('--tiny-tracking');
  // A text says the brand's body tracking itself, so its small words have to say more, and say it again where a screen size changes the step.
  const text = 'ir-text:not([tracking])>';
  const body = 'var(--body-tracking,inherit)';
  const widths = screenWidths(definition.manifest.screens);
  const steps: [string, (fallback: string) => string][] = [];
  const rules = (): string[] => [
    ...steps.flatMap(([step, spaced]) => [`:where(.ir-size-${step}:not([class*=":ir-size-"]))${spaced('inherit')}`, `${text}.ir-size-${step}${spaced(body)}`]),
    // At a screen size that changes the step, the body's spacing comes back once, and then each small step says its own.
    ...BREAKPOINT_NAMES.map(size => `@media (width >= ${widths[size]}rem){${text}[class*="ir:${size}:ir-size-"]{letter-spacing:${body}}${steps.map(([step, spaced]) => `${text}.ir\\:${size}\\:ir-size-${step}${spaced(body)}`).join('')}}`),
  ];
  const smallSpaced = (fallback: string): string => `{letter-spacing:var(--small-tracking,${fallback})}`;
  // The tiny step is spaced as small words are, unless the brand gives it a spacing of its own.
  const tinySpaced = (fallback: string): string => `{letter-spacing:var(--tiny-tracking,var(--small-tracking,${fallback}))}`;
  if (small) steps.push(['small', smallSpaced]);
  if (small || tiny) steps.push(['tiny', tinySpaced]);
  const all = [
    ...(small ? [`:where(.ir\\:text-ir-size-small:not(.ir\\:font-ir-code))${smallSpaced('inherit')}`] : []),
    ...(steps.length > 0 ? rules() : []),
    // Over a text's own body leading. A text with a leading step of its own keeps that.
    ...(set('--tiny-leading') ? ['.ir-size-tiny:not([class*=":ir-size-"],[class*="ir-leading-"]){line-height:var(--tiny-leading,var(--body-leading,inherit))}'] : []),
  ];
  return all.length === 0 ? '' : [...all, ''].join('\n');
}

/**
 * A chosen row in the brand's own fill and words (0325), written only when a brand gives a fill. Every word and mark in the row
 * takes the one colour of words, which the check holds on the fill, and a bar at the row's start says it is chosen in more than
 * colour. Where a brand gives none, each line falls back to what is drawn anyway.
 */
function chosenRowRules(definition: Definition): string {
  if (!definition.manifest.brands.some(id => (setting(definition, id, '--row-chosen-surface')?.trim() ?? 'initial') !== 'initial')) return '';
  const row = ':is(.ir-chosen-row,.ir\\:ir-row-ticked:has(>*>ir-checkbox input:checked)):not(ir-band[tone=strong] *)';
  const roles = [...['text', 'muted', 'secondary', 'accent', 'action', 'action-hover', 'danger', 'success', 'warning'].map(role => `--color-${role}`), ...[1, 2, 3, 4, 5, 6, 7, 8].map(step => `--data-${step}`), '--focus-ring-color'];
  const was = roles.map(name => `--ir--was${name.slice(1)}:var(${name});`).join('');
  const now = roles.map(name => `${name}:var(--ir-row-words,var(--ir--was${name.slice(1)}))`).join(';');
  const bar = (way: string): string => `{box-shadow:inset ${way}0.1875rem 0 0 var(--ir-row-words,transparent)}`;
  return [
    `${row}{${was}--ir-row-words:color-mix(in srgb,var(--row-chosen-surface) 0%,var(--row-chosen-text,var(--color-text)));color:var(--ir-row-words,var(--color-text))}`,
    `${row}>*{${now}}`,
    `${row}>:first-child${bar('')}`,
    `${row}:dir(rtl)>:first-child${bar('-')}`,
    '',
  ].join('\n');
}

/** The label's own drawing of the required mark (0327), written only when a brand stands it before the words. */
function requiredMarkRules(definition: Definition): string {
  if (!definition.manifest.brands.some(id => setting(definition, id, '--required-mark-place')?.trim() === 'start')) return '';
  return "[data-ir-required='']::after{content:var(--ir-required-mark-after,var(--ir-required-mark,none))}\n:has(>[data-ir-required=''])::before{content:var(--ir-required-mark-before,none);margin-inline-end:0.125em;color:var(--ir-required-mark-color,currentColor)}\n";
}

/**
 * The mark on a required field's label (`--required-mark`), as the stylesheet reads it: the symbol and its colour. Where some
 * brand stands it before the words (`--required-mark-place`), each brand also says which end draws it.
 */
function requiredMark(definition: Definition, brand: string): Tokens {
  const mark = setting(definition, brand, '--required-mark')?.trim() ?? 'none';
  const symbol = mark.startsWith('asterisk') ? '"*"' : 'none';
  const drawn = { '--ir-required-mark': symbol, '--ir-required-mark-color': mark === 'asterisk-danger' ? 'var(--color-danger)' : 'currentColor' };
  const first = (id: string): boolean => setting(definition, id, '--required-mark-place')?.trim() === 'start';
  if (!definition.manifest.brands.some(first)) return drawn;
  return { ...drawn, '--ir-required-mark-before': first(brand) ? symbol : 'none', '--ir-required-mark-after': first(brand) ? 'none' : symbol };
}

const FONT_ROLES = ['heading', 'body', 'code'] as const;

/** Where the web target serves font files from, in front of `/assets/files/<sha256>.woff2`. Empty is the site's own address. */
export const FONT_BASE = '';

/** What the font rules can be told. */
export interface FontOptions {
  /** An origin such as `https://registry.example`, with no path. Anything else is taken as the site's own address. */
  readonly fontBase?: string;
}

const ORIGIN = /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/;

/** The base the font files are served from: empty, or an http or https origin with no path, query, quote or space. Else empty. */
export function cleanFontBase(base: string | undefined): string {
  return base !== undefined && ORIGIN.test(base) ? base : FONT_BASE;
}

/**
 * The registered fonts some brand draws text in, by name, sorted. A font nobody uses writes nothing. Each font keeps only
 * the faces whose file is stored and whose values are safe to write into a stylesheet, and a font whose family is not
 * safe, or that has no such face, is left out: the check refuses all of it at the door, and this holds if one slips by.
 */
export function usedFonts(definition: Definition): Map<string, FontAsset> {
  const names = new Set<string>();
  for (const id of definition.manifest.brands) {
    for (const role of FONT_ROLES) {
      const name = brandFont(definition, id, role);
      if (name !== undefined) names.add(name);
    }
  }
  const out = new Map<string, FontAsset>();
  for (const name of [...names].sort()) {
    const font = Object.hasOwn(definition.fonts, name) ? definition.fonts[name] : undefined;
    if (font === undefined || !FONT_FAMILY.test(font.family)) continue;
    const faces = storedFaces(definition, font).filter(isSafeFace);
    if (faces.length > 0) out.set(name, { ...font, faces });
  }
  return out;
}

/** A ratio as the percentage CSS wants, to two places. */
const percent = (ratio: number): string => `${(ratio * 100).toFixed(2)}%`;

const fontUrl = (fontBase: string, file: string): string => `${fontBase}/assets/files/${file}.woff2`;

/** A weight and width a font is drawn at. */
interface DrawnAt {
  readonly weight: number;
  readonly width: number;
  /** Set in capitals, as a heading with `--heading-case: uppercase` is. */
  readonly caps: boolean;
  /** Set in italic, as a heading with `--heading-style: italic` is. */
  readonly italic: boolean;
}

const BODY: DrawnAt = { weight: 400, width: 100, caps: false, italic: false };

/** The fallback face of a family drawn at a weight and width: "<family> Fallback" for body text, else "<family> Fallback 900 75 caps italic". */
function fallbackName(family: string, at: DrawnAt): string {
  if (at.weight === BODY.weight && at.width === BODY.width && !at.caps && !at.italic) return `${family} Fallback`;
  return `${family} Fallback ${at.weight}${at.width === 100 ? '' : ` ${at.width}`}${at.caps ? ' caps' : ''}${at.italic ? ' italic' : ''}`;
}

/** A brand setting, its own or the shared one. */
function setting(definition: Definition, brand: string, name: string): string | undefined {
  const own = definition.brands[brand];
  return (own !== undefined && Object.hasOwn(own, name) ? own[name] : undefined) ?? (Object.hasOwn(definition.sharedTokens, name) ? definition.sharedTokens[name] : undefined);
}

/** The ends of the range a font's faces cover for one property, such as "100 900" or "62% 125%". Nothing for a single value. */
function coverage(font: FontAsset, read: (face: FontAsset['faces'][number]) => string | undefined): [number, number] | undefined {
  const parts = font.faces.map(read).find(value => value !== undefined)?.trim().split(/\s+/).map(part => Number.parseFloat(part));
  return parts === undefined || parts.length !== 2 || parts.some(Number.isNaN) ? undefined : [parts[0] as number, parts[1] as number];
}

/**
 * The weight, width, case and style a brand draws its headings at, as the browser will draw this font: `--heading-weight`
 * and `--heading-stretch`, each held to what the font's faces cover, and `--heading-style` when the font has an italic.
 * A font with no range of its own is drawn as it comes.
 */
function headingDrawnAt(definition: Definition, brand: string, font: FontAsset): DrawnAt {
  const weightValue = (setting(definition, brand, '--heading-weight') ?? '400').trim();
  const askedWeight = /^\d+$/.test(weightValue) ? Number(weightValue) : weightValue === 'bold' ? 700 : 400;
  const weights = coverage(font, face => face.weight);
  const weight = weights === undefined ? askedWeight : Math.round(Math.min(weights[1], Math.max(weights[0], askedWeight)));
  const stretchValue = (setting(definition, brand, '--heading-stretch') ?? 'normal').trim();
  const askedWidth = /^\d+(\.\d+)?%$/.test(stretchValue) ? Number.parseFloat(stretchValue) : (STRETCH_KEYWORDS[stretchValue] ?? 100);
  const widths = coverage(font, face => face.stretch);
  const width = widths === undefined ? 100 : Math.round(Math.min(widths[1], Math.max(widths[0], askedWidth)));
  const caps = (setting(definition, brand, '--heading-case') ?? 'none').trim() === 'uppercase';
  // A font with no italic face is measured upright. Where the brand lets the browser slant it, the slant takes the same room.
  const italic = /^(italic|oblique)(\s|$)/.test((setting(definition, brand, '--heading-style') ?? 'normal').trim()) && font.faces.some(face => face.style === 'italic');
  return { weight, width, caps, italic };
}

/** What a brand draws one role in: its font, and how. Nothing when the role's first family is not a registered font that is written. */
function drawing(definition: Definition, fonts: ReadonlyMap<string, FontAsset>, brand: string, role: (typeof FONT_ROLES)[number]): { name: string; font: FontAsset; at: DrawnAt } | undefined {
  const name = brandFont(definition, brand, role);
  const font = name === undefined ? undefined : fonts.get(name);
  if (name === undefined || font === undefined) return undefined;
  return { name, font, at: role === 'heading' ? headingDrawnAt(definition, brand, font) : BODY };
}

/** For each font, every way some brand draws it, so each gets exactly the fallback faces a stack will name. */
function fallbackInstances(definition: Definition, fonts: ReadonlyMap<string, FontAsset>): Map<string, Map<string, DrawnAt>> {
  const out = new Map<string, Map<string, DrawnAt>>();
  for (const id of definition.manifest.brands) {
    for (const role of FONT_ROLES) {
      const found = drawing(definition, fonts, id, role);
      if (found === undefined) continue;
      const known = out.get(found.name) ?? new Map<string, DrawnAt>();
      known.set(fallbackName(found.font.family, found.at), found.at);
      out.set(found.name, known);
    }
  }
  return out;
}

type Measure = typeof fontMetrics;

interface FontRules {
  readonly css: string;
  /** The names of the fallback families that were written. A stack may name one of these and no other. */
  readonly written: ReadonlySet<string>;
  readonly fonts: ReadonlyMap<string, FontAsset>;
}

/**
 * The font rules: one `@font-face` for each face of each font a brand uses, and for each way a brand draws a font one
 * more face, named "<family> Fallback ...", that draws a local font sized and shifted to take the same room. While the
 * real font loads, the page is set in the fallback, so the real font arriving moves nothing. A fallback is written only
 * when its measurements make a face a browser would take.
 */
function fontRules(definition: Definition, fontBase: string, measure: Measure): FontRules {
  const parts: string[] = [];
  const written = new Set<string>();
  const fonts = usedFonts(definition);
  const drawn = fallbackInstances(definition, fonts);
  for (const [name, font] of fonts) {
    for (const face of font.faces) {
      const lines = [`  font-family: "${font.family}";`, `  src: url("${fontUrl(fontBase, face.file)}") format("woff2");`, `  font-weight: ${face.weight};`, `  font-style: ${face.style};`];
      if (face.stretch !== undefined) lines.push(`  font-stretch: ${face.stretch};`);
      if (face.unicodeRange !== undefined) lines.push(`  unicode-range: ${face.unicodeRange};`);
      lines.push(`  font-display: ${font.display === 'optional' ? 'optional' : 'swap'};`);
      parts.push(`@font-face {\n${lines.join('\n')}\n}\n`);
    }
    // One fallback for each weight, width, case and style the font is drawn at: a bold, narrow or italic heading takes more or less room than body text.
    for (const at of drawn.get(name)?.values() ?? []) {
      const metrics = measure(definition, name, { wght: at.weight, wdth: at.width }, at.italic ? 'italic' : 'normal');
      const fallback = metrics === undefined ? undefined : fallbackFace(metrics, font.fallback, at.caps, at.italic);
      if (fallback === undefined) continue;
      const family = fallbackName(font.family, at);
      written.add(family);
      parts.push(
        `@font-face {\n${[
          `  font-family: "${family}";`,
          `  src: local("${fallback.local}");`,
          ...(at.italic ? ['  font-style: italic;'] : []),
          `  size-adjust: ${percent(fallback.sizeAdjust)};`,
          `  ascent-override: ${percent(fallback.ascentOverride)};`,
          `  descent-override: ${percent(fallback.descentOverride)};`,
          `  line-gap-override: ${percent(fallback.lineGapOverride)};`,
        ].join('\n')}\n}\n`,
      );
    }
  }
  return { css: parts.join('\n'), written, fonts };
}

/** The font rules as the web target writes them. */
export function fontFaces(definition: Definition, options: FontOptions = {}): string {
  return fontRules(definition, cleanFontBase(options.fontBase), fontMetrics).css;
}

/**
 * A brand's font setting with its font's fallback put right after the family. A stack that starts with a family nobody
 * registered, or whose exact fallback face was not written, is left as it is.
 */
function withFallback(definition: Definition, rules: FontRules, brand: string, role: (typeof FONT_ROLES)[number], value: string): string {
  const family = firstFamily(value);
  const site = family === undefined ? undefined : Object.values(definition.fonts).find(candidate => candidate.loaded === 'site' && candidate.family === family);
  if (family !== undefined && site !== undefined) return siteStack(site, family, value);
  const font = family === undefined ? undefined : [...rules.fonts.values()].find(candidate => candidate.family === family);
  if (family === undefined || font === undefined) return webSettingValue(value);
  const fallback = fallbackName(family, role === 'heading' ? headingDrawnAt(definition, brand, font) : BODY);
  if (!rules.written.has(fallback)) return webSettingValue(value);
  const rest = value.indexOf(',') === -1 ? '' : `, ${value.slice(value.indexOf(',') + 1).trim()}`;
  return webSettingValue(`"${family}", "${fallback}"${rest}`);
}

/**
 * A stack whose first family is a font the site loads itself. When the site's loader sets a variable, the stack reads it
 * and keeps the family as the fallback: `var(--font-inter, "Inter"), system-ui, sans-serif`. Else it is left as it is.
 */
function siteStack(font: FontAsset, family: string, value: string): string {
  if (font.variable === undefined || !/^--(?!ir-)[A-Za-z0-9_-]+$/.test(font.variable) || !FONT_FAMILY.test(family)) return webSettingValue(value);
  // The site's variable is written as it is, never prefixed: it is the site's name, which may well be --font-body.
  const rest = value.indexOf(',') === -1 ? '' : `, ${webSettingValue(value.slice(value.indexOf(',') + 1).trim())}`;
  return `var(${font.variable}, "${family}")${rest}`;
}

/** Tokens with each font setting, resolved for this brand (its own, else the shared one), given its font's fallback. */
function fontStacks(definition: Definition, rules: FontRules, brand: string, tokens: Tokens, resolve: boolean): Tokens {
  const out: Record<string, string> = webTokens(tokens);
  for (const role of FONT_ROLES) {
    const name = `--font-${role}`;
    const value = resolve ? setting(definition, brand, name) : Object.hasOwn(tokens, name) ? tokens[name] : undefined;
    if (value !== undefined) out[name] = withFallback(definition, rules, brand, role, value);
  }
  return out;
}

/** What each brand's first screen preloads: its body font's Latin upright face, and its heading font's when that is another file. */
export function fontPreload(definition: Definition, options: FontOptions = {}): Record<string, string[]> {
  const fontBase = cleanFontBase(options.fontBase);
  const fonts = usedFonts(definition);
  const out: Record<string, string[]> = {};
  for (const id of definition.manifest.brands) {
    const files: string[] = [];
    for (const role of ['body', 'heading'] as const) {
      const name = brandFont(definition, id, role);
      const font = name === undefined ? undefined : fonts.get(name);
      const face = font === undefined ? undefined : measuredFace(font);
      if (face !== undefined && !files.includes(face.file)) files.push(face.file);
    }
    out[id] = files.map(file => fontUrl(fontBase, file));
  }
  return out;
}

/**
 * One stylesheet that holds every brand.
 *
 * Every brand is equal: each is switched on by `data-brand`, on the page, on any section,
 * or on the host of a sealed-off section. The default brand also applies to a page that sets none.
 * An author never writes these selectors. They come from the list of brands.
 */
export function brandStylesheet(definition: Definition, options: FontOptions = {}): string {
  return brandStylesheetWith(definition, cleanFontBase(options.fontBase), fontMetrics);
}

/** Where a brand's settings apply. The default brand applies to a page that sets none, and to a shadow-root part whose host sets none (0051). */
function brandGates(defaultBrand: string, id: string): string[] {
  return [...(id === defaultBrand ? [':root:not([data-brand])', ':host(:not([data-brand]))'] : []), `[data-brand="${id}"]`, `:host([data-brand="${id}"])`];
}

/** Each brand block says which icon set is shown. Nested brand sections work because the variable is inherited. */
function shownSet(definition: Definition, id: string): Tokens {
  return Object.fromEntries(iconSetNames(definition).map(set => [`--ir-show-${set}`, set === brandIconSet(definition, id) ? 'inline-flex' : 'none']));
}

/** Everything one brand's block says, as the brand is, or as a side lays it (0130). */
function brandBlock(definition: Definition, rules: FontRules, id: string, fontBase: string, side?: 'dark'): Tokens {
  const own = definition.brands[id] ?? {};
  const { [COARSE_TAP]: _coarse, ...said } = fontStacks(definition, rules, id, own, true);
  return { ...said, ...shownSet(definition, id), ...imageSettings(definition, id, fontBase, side), ...borderPicture(definition, id, own, fontBase, side), ...synthesis(definition, id), ...letterSmoothing(definition, id), ...reasonPlace(definition, id), ...fieldParts(definition, id), ...choiceRow(definition, id), ...requiredMark(definition, id) };
}

/** One run of the brand stylesheet, in its place. The registry sends each by itself, so one brand's change sends its own. */
export interface BrandPart {
  /** `brand:<id>` for a brand's own block; a word for what every brand shares. No two parts have one name. */
  readonly name: string;
  readonly text: string;
}

/** The parts of a brand stylesheet are joined with this, and give the sheet as `brandStylesheet` writes it. */
export const BRAND_PART_JOIN = '\n';

/** The stylesheet, with the font base and the way fonts are measured given. The measuring is a seam, so a test can feed it a bad font. */
export function brandStylesheetWith(definition: Definition, fontBase: string, measure: Measure): string {
  return brandPartsWith(definition, fontBase, measure).map(part => part.text).join(BRAND_PART_JOIN);
}

/** The brand stylesheet cut into its parts, in the order of the cascade (record 0135). */
export function brandStylesheetParts(definition: Definition, options: FontOptions = {}): BrandPart[] {
  return brandPartsWith(definition, cleanFontBase(options.fontBase), fontMetrics);
}

function brandPartsWith(definition: Definition, fontBase: string, measure: Measure): BrandPart[] {
  const { manifest, brands, sharedTokens } = definition;
  const sets = iconSetNames(definition);
  const rules = fontRules(definition, cleanFontBase(fontBase), measure);
  // Nothing here sets font-synthesis for the whole page: a brand that asks for it gets it in its own block, and a brand that
  // does not leaves the site's own choice alone.
  const parts: BrandPart[] = [];
  const add = (name: string, text: string): void => void parts.push({ name, text });
  add('head', `/* ${GENERATED_NOTE} */\n`);
  if (rules.css !== '') add('fonts', `/* Fonts: each face of each font a brand uses, and for each a local fallback that takes the same room. */\n${rules.css}`);
  add('shared', block(':root, :host', { ...fontStacks(definition, rules, manifest.defaultBrand, sharedTokens, false), ...shownSet(definition, manifest.defaultBrand), ...imageSettings(definition, manifest.defaultBrand, fontBase), ...borderPicture(definition, manifest.defaultBrand, sharedTokens, fontBase) }));
  for (const id of manifest.brands) {
    const gates = brandGates(manifest.defaultBrand, id);
    // A brand that takes a font from the shared settings still gets the fallback measured for its own way of drawing it.
    add(`brand:${id}`, `/* Brand ${id}: ${manifest.brandNames[id] ?? id} */\n${block(gates.join(',\n'), brandBlock(definition, rules, id, fontBase))}`);
  }
  // Sides after every brand, so a side wins over its own brand.
  const writer: BlockWriter = {
    block: (one, id, side) => brandBlock(one, rules, id, fontBase, side),
    name: webSettingName,
    value: webSettingValue,
  };
  const dark = darkStylesheet(definition, writer);
  const contrast = contrastStylesheet(definition, writer);
  const coarse = coarseStylesheet(definition, id => brandGates(manifest.defaultBrand, id));
  if (coarse !== '') add('coarse', coarse);
  if (sets.length > 0) {
    const rulesForSets = sets.map(set => `.ir-set-${set}{display:var(--ir-show-${set},none)}\n`);
    add('icon-sets', `/* Icon sets: a set's icons show where the brand in force shows that set. */\n${inBlocksLayer(`${rulesForSets.join('')}.ir-set-pinned{display:inline-flex}\n`)}`);
  }
  const pictures = imageRules(definition, fontBase);
  // A block's element carries these classes beside the blocks' own, so they sit in the blocks' layer too (see layer.ts).
  if (pictures !== '') add('pictures', inBlocksLayer(pictures));
  // The button states read what the emphasis classes set, so their defaults come first and the classes win over them.
  const steps = scaleRules(definition);
  if (steps !== '') {
    // One set of rules to a line, in the order they are written.
    const rules = [
      buttonStateRules(definition.scales['tone'], someOnRequest(definition)),
      areaToneRules(definition),
      openLookRules(definition),
      toneHoverRules(definition),
      wrongBoxRules(definition),
      chosenWashRules(definition),
      chosenTabRules(definition),
      ownLookRules(definition),
      bareWordRules(definition),
      smallLeadingRules(definition),
      labelLeadingRules(definition),
      chosenRowRules(definition),
      requiredMarkRules(definition),
      buttonLeadingRules(definition),
      sideRoomRules(definition),
      smallTrackingRules(definition),
      fieldPartsRules(definition),
      choiceRowRules(definition),
      handedSteps(definition),
      steps,
    ];
    add('steps', inBlocksLayer(rules.join('')));
  }
  add('canvas', canvasRules(definition));
  if (dark !== '') add('dark', dark);
  // After the dark sides, so a reader who asks for both gets both.
  if (contrast !== '') add('contrast', contrast);
  // Print last, so paper's values follow each brand's own (0032).
  add('print', printStylesheet(definition));
  const sheet = parts.map(part => part.text).join(BRAND_PART_JOIN);
  // Its mark, so the runtime can tell a second brand stylesheet on the page, such as one a part built from an older
  // definition (record 0051). The fingerprint is of the rest of the sheet, so two definitions that differ get two marks.
  const mark = `${manifest.name} ${createHash('sha256').update(sheet).digest('hex').slice(0, 12)}`;
  add('mark', `/* Its mark (0051). */\n:where(:root, :host) {\n  --ir-brands: ${JSON.stringify(mark)};\n}\n`);
  return parts;
}

/** The mark the page drawer sets on a framed page, or one with its backdrop (issue 146). */
const CANVAS = '[data-ir-canvas]';

/**
 * The document canvas behind a framed page, in the page's surface (issue 146), so nothing of another colour shows past the page's
 * edge or when it is pulled past its end. A page in the brand of the document reads the brand's setting. A page in a brand set
 * on a section inside the document cannot pass its setting up, so each brand's surface is written out here, as the brand
 * resolves it. The drawer writes the page's brand on the root (`data-ir-behind`). The stylesheet looks for the page itself only
 * where scripts are off, since a root that asks what it holds is styled again, with all that inherits from it, at every small
 * change (issue 375). Not important: a site's own rule for its document still wins, and a page set to plain with no backdrop paints nothing.
 */
export function canvasRules(definition: Definition): string {
  const { manifest, brands, sharedTokens } = definition;
  const rules = [':root[data-ir-behind]{background-color:var(--color-surface)}'];
  const still = [`:root:has(${CANVAS}){background-color:var(--color-surface)}`];
  for (const id of manifest.brands) {
    const surface = resolveToken('--color-surface', brands[id] ?? {}, sharedTokens);
    if (surface === undefined) continue;
    rules.push(`:root[data-ir-behind="${id}"]{background-color:${webSettingValue(surface)}}`);
    still.push(`:root:has(${CANVAS}:is([data-brand="${id}"],[data-brand="${id}"] *)){background-color:${webSettingValue(surface)}}`);
  }
  return `/* The document canvas behind a framed page, in the page's surface. */\n@layer ${BLOCKS_LAYER} {\n${rules.join('\n')}\n@media (scripting: none) {\n${still.join('\n')}\n}\n}\n`;
}

/** What a button's fill, words and edge read under a pointer and while pressed. */
const BUTTON_STATE_PARTS = { surface: 'background-color', text: 'color', 'border-color': 'border-color' } as const;

/**
 * A button under a pointer and while pressed (#132). Each emphasis class points `--ir-button-hover-*` and `--ir-button-press-*`
 * at its step's brand settings; a button with no emphasis reads the primary ones. The rules sit in the blocks' layer beside the
 * emphasis classes and are more particular than them, so the state wins. A disabled or working button (`aria-disabled`) keeps
 * its look. Hover is only for a pointer that can hover, so a tap on a phone does not leave a button looking hovered.
 */
export function buttonStateRules(tones?: Scale, onRequest = false): string {
  const read = (state: string): string => Object.entries(BUTTON_STATE_PARTS).map(([part, property]) => `${property}:var(--ir-button-${state}-${part})`).join(';');
  const defaults = ['hover', 'press'].flatMap(state => Object.keys(BUTTON_STATE_PARTS).map(part => `--ir-button-${state}-${part}:var(${webSettingName(`--button-${state}-${part}`)})`));
  return [
    '/* Buttons under a pointer and while pressed: each emphasis step sets what these read. */',
    `:is(.ir-frame-button,.ir\\:ir-frame-button){${defaults.join(';')}}`,
    // An edge at the tone step follows the words under a pointer and pressed. Where a tone is named, the edge holds it in every
    // state: the brand's hover words take the tone's place on the label, and each tone is floored against the page (#340).
    `:is(.ir-frame-button,.ir\\:ir-frame-button).ir-outline-tone{--ir-button-hover-border-color:var(--edge-tone);--ir-button-press-border-color:var(--edge-tone)}`,
    ...(tones?.steps ?? []).map(step => {
      const colour = `var(${webSettingName(stepSetting(tones as Scale, step))})`;
      return `:is(.ir-frame-button,.ir\\:ir-frame-button).ir-outline-tone.ir-tone-${step}{border-color:${colour};--ir-button-hover-border-color:${colour};--ir-button-press-border-color:${colour}}`;
    }),
    ...pageToneRules(tones),
    ...groundRules(tones),
    ...areaToggleRules(tones),
    ...areaClearRules(),
    // The action wash from one colour to another (0111). The product writes the gradient, in sRGB so it is the mix the check
    // measured. With no second colour set the whole value is nothing, so the wash stays flat. Forced colours draw no fill.
    '@media (forced-colors:none){.ir-wash-action{background-image:linear-gradient(var(--wash-action-direction) in srgb,var(--wash-action),var(--wash-action-end))}}',
    // An underlined row of tabs may have a chosen fill and words of its own (0116). In a dark area and in a picked card it gives
    // them up for the shared pair, which those point at their own colours.
    'ir-row[look="tabs"]{--ir-tab-line-fill:var(--tab-underline-surface);--ir-tab-words:var(--tab-underline-text)}',
    ':is([style*="--pick-surface:"],.ir\\:ir-area,.ir\\:ir-chosen-card) ir-row[look="tabs"]{--ir-tab-line-fill:initial;--ir-tab-words:initial}',
    // A disabled button says why below it, or beside it where the line has room (`--reason-place`). One drawn as its icon alone
    // says it in a box on request (0103), so its reason, a popover, is left out. Unlayered, so it wins over
    // the classes the atom wrote.
    ':is(ir-button,ir-toggle-button)>[data-ir-reason]:not([popover]){display:var(--ir-reason-display,block)}',
    ':is(ir-button,ir-toggle-button)>button:has(+[data-ir-reason]:not([popover])){margin-inline-end:var(--ir-reason-gap,0px)}',
    'ir-button>button.ir\\:w-full:has(+[data-ir-reason]:not([popover])){width:var(--ir-reason-width,100%)}',
    // The same for a tick or a switch, after its words.
    `:is(ir-checkbox,ir-radio,ir-switch)>[data-ir-reason]${onRequest ? ':not([popover])' : ''}{display:var(--ir-reason-display,block)}`,
    ...(onRequest ? ON_REQUEST_RULES : []),
    ':is(ir-checkbox,ir-radio,ir-switch)>label:has(+[data-ir-reason]){margin-inline-end:var(--ir-reason-gap,0px)}',
    // A typed field's box gives up room for its reason where the line has it, and keeps at least the width of the brand's
    // narrow step. A select's arrow sits at the end of its block, and a field that opens a list, or holds its label or has it beside
    // it, lays itself out its own way, so those say it below.
    `${REASON_FIELDS}{flex-direction:var(--ir-reason-flow,column);flex-wrap:wrap;align-items:var(--ir-reason-align,normal);column-gap:var(--ir-reason-gap,0px)}`,
    // A text field's block already lays its parts out. The others are blocks until a brand puts the reason beside them.
    `${REASON_FIELDS}:not(ir-text-field){display:var(--ir-reason-field,block)}`,
    `${REASON_FIELDS}>label{flex-basis:var(--ir-reason-label,auto)}`,
    `${REASON_FIELDS}>:is(input,textarea,div){flex:var(--ir-reason-box,0 1 auto);min-width:0}`,
    // A toggle button under a pointer takes a light fill: the brand's share of its own words colour, so it is light on a dark
    // area too. 0%, the default, draws nothing.
    '@media (hover:hover){ir-toggle-button>button:hover:not([aria-disabled="true"]):not(:disabled){background-image:linear-gradient(color-mix(in srgb,currentColor var(--toggle-hover-tint),transparent) 0 0)}}',
    `@media (hover:hover){:is(.ir-frame-button,.ir\\:ir-frame-button):hover:not([aria-disabled="true"]){${read('hover')}}}`,
    `:is(.ir-frame-button,.ir\\:ir-frame-button):active:not([aria-disabled="true"]){${read('press')}}`,
    '',
  ].join('\n');
}

/**
 * A toggle button with no fill of its own stands on whatever is behind it, so in a dark area its words, and a symbol in a
 * tone no area swaps (a data colour, or disabled), take the area's words (0091), as success and warning words do. The filled
 * shape still says pressed. On the page nothing names an area's words, so each keeps its own colour.
 */
function areaToggleRules(tones: Scale | undefined): string[] {
  const clear = 'ir-toggle-button>button.ir-wash-clear';
  const kept = (tones?.steps.map(String) ?? []).filter(step => /^(disabled|data-\d+)$/.test(step));
  return [
    `${clear}{color:var(--ir-area-words,var(--wash-clear-text))}`,
    ...kept.map(step => `${clear} .ir-icontone-${step}{color:var(--ir-area-words,var(${webSettingName(stepSetting(tones as Scale, step))}))}`),
  ];
}

/**
 * A button with a clear wash has no fill of its own, so in a filled area or an inverse panel its words and symbol take the
 * area's words, in every state. Under a pointer a line of that colour rings it, so the change is not of colour alone.
 */
function areaClearRules(): string[] {
  const clear = ':is(.ir\\:ir-area) :is(.ir-frame-button,.ir\\:ir-frame-button).ir-wash-clear:not([aria-disabled="true"])';
  return [
    `${clear}{color:var(--ir-area-words);background-color:transparent}`,
    `${clear} [class*="ir-icontone-"]{color:inherit}`,
    `@media (hover:hover){${clear}:hover{color:var(--ir-area-words);background-color:transparent;box-shadow:inset 0 0 0 var(--rule-width) currentColor}}`,
  ];
}

/** The emphasis steps whose fill no dark area swaps, so the tones the check lets them take are read on their own fill. */
const OWN_FILL = ':where(.ir-emphasis-secondary,.ir-emphasis-quiet,.ir-emphasis-text)';

/**
 * A button that keeps its own fill keeps the page's tones too (issue 350). A dark area, such as an inverse panel or a band,
 * points the tone settings at its own light words for what is drawn on it, but this button is drawn on its own light fill.
 * Each brand's tone is kept under another name where the brand is set, out of reach of any area inside it, and the button's
 * words, icon and toned edge read that. A pointer and a press still bring their own words, as everywhere.
 */
function pageToneRules(tones: Scale | undefined): string[] {
  if (tones === undefined) return [];
  const steps = tones.steps.map(step => ({ step, own: webSettingName(stepSetting(tones, step)), kept: `--ir-page-tone-${step}` }));
  const frame = `:is(.ir-frame-button,.ir\\:ir-frame-button)${OWN_FILL}`;
  return [
    `:where(:root,:host,[data-brand]){${steps.map(({ own, kept }) => `${kept}:var(${own})`).join(';')}}`,
    ...steps.flatMap(({ step, kept }) => [
      `${frame}.ir-tone-${step},${frame} .ir-tone-${step}{color:var(${kept})}`,
      `${frame}.ir-outline-tone.ir-tone-${step}{border-color:var(${kept});--ir-button-hover-border-color:var(${kept});--ir-button-press-border-color:var(${kept})}`,
    ]),
  ];
}

/**
 * A button with a see-through fill is drawn on the dark area it stands in, so its tone is the area's colour for that tone, as
 * the area points it (an inverse panel's accent, or the area's words). A brand that fills such a button keeps the page's tone
 * on that fill (issue 350), so nothing is written for an emphasis every brand fills.
 */
function areaToneRules(definition: Definition): string {
  const { manifest, brands, sharedTokens } = definition;
  const tones = definition.scales['tone'];
  const emphasis = definition.scales['emphasis'];
  if (tones === undefined || emphasis === undefined) return '';
  // Data colours and the disabled grey are the same in every area.
  const steps = tones.steps.map(String).filter(step => !/^(disabled|data-\d+)$/.test(step));
  return ['text', 'secondary', 'quiet']
    .flatMap(kind => {
      const through = manifest.brands.filter(id => letsAreaThrough(stepSetting(emphasis, kind), name => resolveToken(name, brands[id] ?? {}, sharedTokens)));
      if (through.length === 0) return [];
      // Where brands differ, each says whether its button keeps the page's tone, which is read where the brand is set.
      const mixed = through.length < manifest.brands.length;
      const own = (step: string): string => `--ir-filled-tone-${kind}-${step}`;
      const said = mixed
        ? manifest.brands.map(id => `${brandGates(manifest.defaultBrand, id).join(',')}{${steps.map(step => `${own(step)}:${through.includes(id) ? 'initial' : `var(${webSettingName(stepSetting(tones, step))})`}`).join(';')}}`)
        : [];
      const frame = `:where(.ir\\:ir-area) :is(.ir-frame-button,.ir\\:ir-frame-button):where(.ir-emphasis-${kind}:not(.ir-own-look))`;
      return [
        ...said,
        ...steps.flatMap(step => {
          const colour = `var(${webSettingName(stepSetting(tones, step))})`;
          const value = mixed ? `var(${own(step)},${colour})` : colour;
          return [`${frame}.ir-tone-${step},${frame} .ir-tone-${step}{color:${value}}`, `${frame}.ir-outline-tone.ir-tone-${step}{border-color:${value};--ir-button-hover-border-color:${value};--ir-button-press-border-color:${value}}`];
        }),
      ];
    })
    .map(rule => `${rule}\n`)
    .join('');
}

/** The button colours a dark area points at its own words, which a button keeping its own look takes back (0270). */
const AREA_SWAPPED = ['surface', 'text', 'border-color', 'quiet-surface', 'quiet-text', 'quiet-hover-surface', 'quiet-hover-text', 'quiet-press-surface', 'quiet-press-text'].map(part => `--button-${part}`);

/** What else a dark area points at its own fill and words, or takes away (`ir-area`, `ir-inverse`, `ir-filled`), but for the tones. */
const AREA_TAKEN = [
  '--color-surface', '--color-overlay', '--color-raised', '--color-line', '--color-line-strong', '--color-action-hover', '--focus-ring-color', '--focus-ring-softness', '--watermark-ink', '--highlight-surface', '--card-top-color', '--card-hover-surface',
  '--field-surface', '--field-filled-surface', '--field-line', '--pick-surface', '--pick-line', '--chosen-surface', '--chosen-text', '--chosen-line', '--toggle-surface', '--badge-surface', '--badge-text', '--badge-border-color',
  '--tab-selected-text', '--tab-selected-surface', '--pages-current-edge', '--pages-current-surface', '--pages-current-text', '--table-head-line', '--table-head-surface', '--nav-current-surface', '--nav-current-mark', '--nav-current-text', '--side-link-text', '--link-line-colour',
  '--tree-selected-surface', '--disclosure-surface', '--disclosure-filled-surface', '--disclosure-nested-surface', '--disclosure-nested-tone', '--disclosure-icon-tone',
  ...AREA_SWAPPED,
];

/** The name a setting is kept under where the brand is set, out of reach of any area inside it. */
const keptName = (name: string): string => `--ir-page${name.slice(1)}`;

/**
 * A pale box in a dark area, or in a picked card, is a page again: a stack, a card or a bar with a pale wash gives back what the area pointed
 * elsewhere, so the words, links, edges and controls in it are drawn as the same box draws them on the page. A part with a
 * pale fill of its own (`ir-own-tones`) gives back the tones alone: its edge and its ring stand on the area.
 *
 * Only the two classes are looked for, and then an area round them, so an element that is neither costs nothing. What the box
 * says of its muted words, in a tint, still holds.
 */
function groundRules(tones: Scale | undefined): string[] {
  const area = ':where([style*="--pick-surface:"],.ir\\:ir-area,.ir\\:ir-chosen-card)';
  const given = (tones?.steps ?? []).map(step => `${webSettingName(stepSetting(tones as Scale, step))}:var(--ir-page-tone-${step})`);
  return [
    `:where(:root,:host,[data-brand]){${AREA_TAKEN.map(name => `${keptName(name)}:var(${webSettingName(name)})`).join(';')}}`,
    ...(given.length === 0 ? [] : [`${area} .ir-own-tones,${area} .ir-ground{${given.join(';')}}`]),
    `${area} .ir-ground{${AREA_TAKEN.map(name => `${webSettingName(name)}:var(${keptName(name)})`).join(';')};--ir-area-fill:initial;--ir-area-words:initial;--ir-area-ring:initial;--ir-chosen-fill:initial;--ir-chosen-words:initial}`,
    // A dark area in a picked card fills its own fields, not with the card's chosen fill.
    ':where(.ir\\:ir-chosen-card) .ir\\:ir-area{--ir-chosen-fill:initial;--ir-chosen-words:initial}',
    `${area} .ir-ground[class*="--color-muted"]{--color-muted:var(--ir-wash-words)}`,
  ];
}

/** Whether any page, composition or variant writes the setting `name`, so a rule only some of them need is left out of the rest. */
function writes(definition: Definition, name: string): boolean {
  // The atoms' own cards name the setting too, so only what places blocks is read.
  const placed = Object.values(definition.entries).map(card => ('composition' in card ? card.composition : undefined));
  return JSON.stringify([placed, definition.variants]).includes(`"${name}"`);
}

/** Whether anything is placed in the corner of an overlay. `corner` names a setting of other blocks too, which takes no list. */
function fillsCorner(definition: Definition): boolean {
  return Object.values(definition.entries).some(card => 'composition' in card && JSON.stringify(card.composition ?? []).includes('"corner":['));
}

/**
 * `ownlook` (0270): a button, or a link drawn as one, keeps the brand's own button colours on a washed, dark or picture ground.
 * A dark area points those settings at its words and fill, so each is kept under another name where the brand is set, out of
 * reach of any area, and the button takes it back for itself. It draws no area ring: its own fill and edge are all it has, and
 * the check holds its words readable where it stands (IR528).
 */
function ownLookRules(definition: Definition): string {
  if (!writes(definition, 'ownlook')) return '';
  return [
    `:is(.ir-frame-button,.ir\\:ir-frame-button).ir-own-look{${AREA_SWAPPED.map(name => `${webSettingName(name)}:var(${keptName(name)})`).join(';')};--ir-area-ring:initial}`,
    '',
  ].join('\n');
}

/** What a button of one kind draws while what it opens is open, in one brand: its own look under a pointer, or pressed. */
function openLook(definition: Definition, id: string, setting: string): 'hover' | 'press' | undefined {
  const value = resolveToken(`${setting}-open-look`, definition.brands[id] ?? {}, definition.sharedTokens)?.trim();
  return value === 'hover' || value === 'press' ? value : undefined;
}

/**
 * A button whose menu, popover or panel is open (`aria-expanded`) may hold the fill, words and edge its kind has under a pointer
 * or pressed (0298). Nothing is written for a kind no brand asks it of. Its own class picks the button, so no other element is
 * looked at, and what is asked of its surroundings is asked only while it is open. Pressing it shows the press as ever. A menu
 * bar's buttons have a fill of their own for this (0199).
 */
function openLookRules(definition: Definition): string {
  const { manifest } = definition;
  const emphasis = definition.scales['emphasis'];
  if (emphasis === undefined) return '';
  return emphasis.steps
    .map(String)
    .flatMap(kind =>
      (['hover', 'press'] as const).flatMap(look => {
        const asking = manifest.brands.filter(id => openLook(definition, id, stepSetting(emphasis, kind)) === look);
        const button = kind === 'primary' ? ':is(.ir-emphasis-primary,:not([class*="ir-emphasis-"]))' : `.ir-emphasis-${kind}`;
        const bar = kind === 'text' ? ',[role="menubar"] *' : '';
        const drawn = Object.entries(BUTTON_STATE_PARTS).map(([part, property]) => `${property}:var(--ir-button-${look}-${part})`).join(';');
        const rule = (gate: string, outside: string): string => `${gate}:is(.ir-frame-button,.ir\\:ir-frame-button)${button}[aria-expanded="true"]:where(:not(:active:not([aria-disabled="true"])${bar}${outside})){${drawn}}\n`;
        if (asking.length === manifest.brands.length) return [rule('', '')];
        // A part in another brand inside this one is not asked for.
        return asking.map(id => rule(`:where(${brandGates(manifest.defaultBrand, id).join(',')}) `, `,[data-brand="${id}"] [data-brand]:not([data-brand="${id}"]) *${id === manifest.defaultBrand ? `,:root:not([data-brand]) [data-brand]:not([data-brand="${id}"]) *` : ''}`));
      }),
    )
    .join('');
}

/**
 * On a bare overlay, and in the corner of any (0275), what it holds takes the scrim's words colour, and a button with no fill of its own is no exception: its
 * brand's words are made for the page, and are black on the scrim. A brand that fills such a button keeps its words on that fill.
 */
function bareWordRules(definition: Definition): string {
  if (!writes(definition, 'bare') && !fillsCorner(definition)) return '';
  const { manifest, brands, sharedTokens } = definition;
  const emphasis = definition.scales['emphasis'];
  if (emphasis === undefined) return '';
  // The same states the emphasis is drawn in, so each takes the scrim's words only where its own fill lets the scrim through.
  const pressed = ':active:not([aria-disabled="true"])';
  return ['text', 'secondary', 'quiet']
    .flatMap(kind =>
      // Each look a brand gives an open button: nothing of its own, as under a pointer, or as pressed (0298).
      [undefined, 'hover', 'press'].flatMap(look => {
        const asking = manifest.brands.filter(id => openLook(definition, id, stepSetting(emphasis, kind)) === look);
        if (asking.length === 0) return [];
        const open = '[aria-expanded="true"]';
        const states = [
          ['', `:not(:hover,${pressed}${look === undefined ? '' : `,${open}`})`],
          ['-hover', look === undefined ? `:hover:not(${pressed})` : look === 'hover' ? `:is(:hover,${open}):not(${pressed})` : `:hover:not(${pressed},${open})`],
          ['-press', look === 'press' ? `:is(${pressed},${open})` : pressed],
        ] as const;
        return states.flatMap(([state, when]) => {
          const through = asking.filter(id => letsAreaThrough(`${stepSetting(emphasis, kind)}${state}`, name => resolveToken(name, brands[id] ?? {}, sharedTokens)));
          if (through.length === 0) return [];
          const at = `:where(${when})`;
          const gates = through.length === manifest.brands.length ? [''] : through.map(id => `:where(${brandGates(manifest.defaultBrand, id).join(',')}) `);
          return gates.map(gate => `${gate}.ir-bare :is(.ir-frame-button,.ir\\:ir-frame-button).ir-emphasis-${kind}${at}:not(.ir-own-look,[class*="ir-tone-"],[class*="ir-wash-"]){color:var(--ir-area-words)}\n`);
        });
      }),
    )
    .join('');
}

/**
 * Steps whose class hands a colour or a room to what reads it, where the step's own setting is not the whole value.
 *
 * - A tick in a tone draws its filled part in it. A data colour and the disabled grey are not swapped in every dark area or in a
 *   picked card, so there they give way to the words. The action tone is what the fill reads anyway: named again, it would read itself.
 * - A radio drawn as a card reads the room inside it, since the chosen card's thicker edge takes some of it.
 * - A stack filled with a wash says the fill and the words what is in it is drawn in (0090). A scrim's fill is its solid colour (0107).
 */
function handedSteps(definition: Definition): string {
  const each = (scale: Scale | undefined, rule: (step: string, setting: string) => string): string[] => (scale?.steps ?? []).map(step => rule(String(step), webSettingName(stepSetting(scale as Scale, step))));
  return [
    ...each(definition.scales['tone'], (step, setting) => {
      const own = /^(disabled|data-\d+)$/.test(step) ? `var(--ir-area-words,var(--ir-chosen-words,var(${setting})))` : `var(${setting})`;
      return `.ir-ticktone-${step}{${setting === '--color-action' ? '' : `--color-action:${own};`}--color-action-hover:${own}}`;
    }),
    ...each(definition.scales['space'], (step, setting) => `.ir-pickroom-${step}{--ir-pick-room:var(${setting})}`),
    ...each(definition.scales['wash'], (step, setting) => (step === 'clear' ? '' : `.ir\\:ir-filled.ir-wash-${step}{--ir-area-fill:var(${setting}${step === 'scrim' ? '-color' : ''});--ir-area-words:var(${setting}-text)}`)),
    // The same for a box filled with a data colour in full.
    ...each(definition.scales['fill'], (step, setting) => `.ir\\:ir-filled.ir-fill-${step}{--ir-area-fill:var(${setting});--ir-area-words:var(${setting}-text)}`),
    '',
  ].filter((rule, index, all) => rule !== '' || index === all.length - 1).join('\n');
}

/**
 * A step read by what a block holds, not by the block: a layer's `inset` stands back the children it places. Said on the block
 * itself, a layer inside a layer would move by its own inset and not the outer one's (#375).
 */
const ON_CHILDREN = new Set(['inset']);

/**
 * One class for each step of each scale, reading the step's brand setting: `.ir-gap-4{gap:var(--space-4)}`.
 * A block names a step and gets the class, so it never holds a value. A step a customer adds gets its class here too.
 */
export function scaleRules(definition: Definition): string {
  const rules: string[] = [];
  const perScreen = screenSettings(definition);
  const screens: Record<string, string[]> = Object.fromEntries(BREAKPOINT_NAMES.map(size => [size, []]));
  for (const scale of Object.values(definition.scales)) {
    for (const [setting, property] of Object.entries(scale.css ?? {})) {
      for (const step of scale.steps) {
        const own = stepSetting(scale, step);
        // A string is one or more properties that read the step's setting. An object says what each property reads.
        const declarations = typeof property === 'string' ? property.split(',').map(one => `${one}:var(${webSettingName(own)})`) : Object.entries(property).map(([name, read]) => `${name}:${readOf(read.replaceAll('{setting}', () => own).replaceAll('{step}', String(step)))}`);
        // One direction of a gap names its class twice, so it beats \`gap\`, whichever rule comes later (#355).
        const named = setting === 'gapinline' || setting === 'gapblock' || setting === 'arrowgap' ? `ir-${setting}-${step}.ir-${setting}-${step}` : `ir-${setting}-${step}`;
        const held = ON_CHILDREN.has(setting) ? '>*' : '';
        // Nothing a layer places takes the inset of a layer further out. No weight, so the step classes win.
        if (held !== '' && step === scale.steps[0]) rules.push(`:where(ir-layer>*){--ir-${setting}:0}`);
        rules.push(`.${named}${held}{${declarations.join(';')}}`);
        // A setting some card takes per screen (0040) gets a class for each screen size too: `ir:md:ir-padding-6`, from md up.
        if (perScreen.has(setting)) for (const size of BREAKPOINT_NAMES) screens[size]?.push(`.ir\\:${size}\\:ir-${setting}-${step}${named.slice(`ir-${setting}-${step}`.length).replace('.ir-', `.ir\\:${size}\\:ir-`)}${held}{${declarations.join(';')}}`);
      }
    }
  }
  if (rules.length === 0) return '';
  // Smallest first, so a larger screen's step wins over a smaller one's.
  const widths = screenWidths(definition.manifest.screens);
  const sized = BREAKPOINT_NAMES.filter(size => (screens[size] ?? []).length > 0).map(size => `@media (width >= ${widths[size]}rem){\n${(screens[size] ?? []).join('\n')}\n}`);
  return `/* Scale steps: a class for each step a block may be given. */\n${[...rules, ...sized].join('\n')}\n`;
}

/** Every block setting that some card says may change at each screen size (`scale:space per screen`). */
function screenSettings(definition: Definition): Set<string> {
  const names = new Set<string>();
  for (const card of Object.values(definition.entries)) {
    for (const [name, shape] of Object.entries(card.props?.properties ?? {})) // A spacer's size takes the space scale's box, so its steps per screen are the box's (375).
      if (shape.scale !== undefined && shape.responsive === true) names.add(shape.scale === 'space' && name === 'size' ? 'box' : name);
  }
  return names;
}

type WebIconSetData = { style: 'line' | 'fill'; viewBox: string; flip: string[]; icons: Record<string, IconNode[]> };

/** The sets the web target carries: each one some brand picks, or some icon in use is pinned to. Sorted. */
function iconSetNames(definition: Definition): string[] {
  const names = new Set(definition.manifest.brands.map(id => brandIconSet(definition, id)));
  for (const name of iconsUsed(definition)) {
    const set = splitIconName(name).set;
    if (set !== undefined) names.add(set);
  }
  return [...names].filter(name => ownValue(definition.iconSets, name) !== undefined).sort();
}

/** The icons in use, in each set the web target carries, keyed by shared name (a pin by `set:name`, only in the pinned set). */
export function webIcons(definition: Definition): { sets: Record<string, WebIconSetData>; brands: Record<string, string>; base: string; aliases: Record<string, string> } {
  const used = iconsUsed(definition);
  const sets: Record<string, WebIconSetData> = {};
  for (const name of iconSetNames(definition)) {
    const set = ownValue(definition.iconSets, name);
    if (set === undefined) continue;
    const icons: Record<string, IconNode[]> = {};
    const flip: string[] = [];
    for (const key of used) {
      const pin = splitIconName(key).set;
      if (pin !== undefined && pin !== name) continue;
      const found = findIcon(definition, name, key);
      if (found === undefined) continue;
      icons[key] = [...found.nodes];
      if (set.flip?.includes(found.own)) flip.push(key);
    }
    sets[name] = { style: set.style, viewBox: set.viewBox, flip, icons };
  }
  const brands = Object.fromEntries(definition.manifest.brands.map(id => [id, brandIconSet(definition, id)]));
  // All of the base set's aliases, not only those whose target is used: there are few, and an old name must still be found.
  const aliases = { ...(ownValue(definition.iconSets, definition.baseIconSet)?.aliases ?? {}) };
  return { sets, brands, base: definition.baseIconSet, aliases };
}

/**
 * The definition as the web target takes it: what `web/definition.json` holds, and what the registry serves live as its
 * `definition` key. One function, so a page registered live brings its icons the same way a build does.
 */
export function webBundle(definition: Definition, options: FontOptions = {}): Record<string, unknown> & { icons: ReturnType<typeof webIcons>; fonts: { base: string; preload: Record<string, string[]> }; images: WebImages } {
  const { manifest, entries, words, content, contract } = definition;
  // Everything the web target needs to draw pages, in one file. What a card says for people and tools is left out (0143), and
  // so is the backend's own description.
  return {
    manifest,
    entries: each(entries, cardForPages),
    words,
    content,
    contract: { calls: contract.calls, actions: contract.actions, state: contract.state, ...(Object.keys(contract.constraints ?? {}).length === 0 ? {} : { constraints: contract.constraints }), ...(Object.keys(contract.maps ?? {}).length === 0 ? {} : { maps: contract.maps }), ...(Object.keys(contract.apis ?? {}).length === 0 ? {} : { apis: contract.apis }) },
    // What the registry knows before anything loads: who provides each name, the tiers, and what each page activates and warms.
    plan: planOf(definition),
    helpers: each(definition.helpers, helperForPages),
    formatters: each(definition.formatters ?? {}, formatterForPages),
    icons: webIcons(definition),
    fonts: { base: cleanFontBase(options.fontBase), preload: fontPreload(definition, options) },
    images: webImages(definition, cleanFontBase(options.fontBase)),
    // What each behaviour reads, so the runtime knows which reads are parts (0053).
    behaviours: each(definition.behaviours ?? {}, (card, name) => behaviourForPages(name, card)),
    // The named looks of each block (0063): variants[block][name] is a bundle of that block's own settings, each a step.
    ...(Object.keys(definition.variants ?? {}).length === 0 ? {} : { variants: variantsOf(definition) }),
  };
}

/** The variants of each block, by block then variant name, as the settings each one sets (0063). */
function variantsOf(definition: Definition): Record<string, Record<string, Record<string, unknown>>> {
  // Maps with no prototype, so a block or a variant named like something every object has is only a name.
  const out: Record<string, Record<string, Record<string, unknown>>> = Object.create(null) as Record<string, Record<string, Record<string, unknown>>>;
  for (const set of Object.values(definition.variants ?? {})) {
    const own = (out[set.block] ??= Object.create(null) as Record<string, Record<string, unknown>>);
    for (const [name, body] of Object.entries(set.variants ?? {})) own[variantKey(set, name)] = { ...body.settings };
  }
  return out;
}

/** Every setting's final value, per brand, as plain data. This is what other platforms read. */
export function resolvedTokens(definition: Definition): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const id of definition.manifest.brands) {
    const brand = definition.brands[id] ?? {};
    const resolved: Record<string, string> = {};
    for (const name of [...Object.keys(definition.sharedTokens), ...Object.keys(brand)]) {
      const value = resolveToken(name, brand, definition.sharedTokens);
      if (value !== undefined) resolved[name] = value;
    }
    out[id] = resolved;
  }
  return out;
}

/**
 * Where the web target keeps `register`, inside the product. The generated list of registrations imports it from here.
 * Worked out from this file's own address, so it works under plain Node as well as bun.
 */
function webRegister(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'src', 'blocks', 'register.ts');
}

/** Where the web target keeps `registerBehaviour`, inside the product. */
function webBehaviours(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'src', 'behaviours', 'behaviour.ts');
}

/** The local name a behaviour's code is imported under: `trap-focus` is `trapFocusBehaviour`. */
function behaviourExport(name: string): string {
  return `${name.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())}Behaviour`;
}

/** A path written into a generated file: always with forward slashes, always starting with a dot. */
function importPath(from: string, to: string): string {
  const path = relative(from, to).split('\\').join('/');
  return path.startsWith('.') ? path : `./${path}`;
}

/** A path written into a generated import: no extension, so a bundler and the compiler both resolve it, and TypeScript does not refuse it. */
function importSpecifier(from: string, to: string): string {
  return importPath(from, to).replace(/\.(?:[cm]?[jt]s|tsx|jsx)$/, '');
}

/**
 * The web target's list of registrations: `registerOwnBlocks()`, one `register` call for each coded card that names web code.
 * The product's own blocks and a company's blocks are written here the same way, from their cards.
 *
 * Registration is a call the site makes, not a side effect of importing the file, so a bundler keeps it even in a
 * package marked `"sideEffects": false`. Imports carry no extension (the check refuses a code file that sits beside a
 * file of the same name, IR713).
 */
export function webRegistrations(definition: Definition, outDir: string): string {
  const from = join(outDir, 'web');
  // A released library's blocks are registered inside the library's own web code, so only the definition's own are listed.
  const coded = Object.values(definition.entries)
    .filter(card => card.kind === 'coded' && !definition.locked.includes(card.name) && definition.sources[card.name]?.['web'] !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  // A library is reached through `release.ts`, written beside this file, so one place says where the release is found.
  const registerFrom = definition.library === undefined ? importSpecifier(from, webRegister()) : './release';
  // Behaviours (0053) are registered the same way, from their cards: the product's base and a company's own.
  const behaviours = Object.values(definition.behaviours ?? {})
    .filter(card => !definition.locked.includes(card.name) && definition.behaviourSources?.[card.name]?.['web'] !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const lines = [`// ${GENERATED_NOTE}`];
  if (coded.length === 0 && behaviours.length === 0) return `${lines.join('\n')}\n// This definition has no coded blocks or behaviours of its own.\nexport function registerOwnBlocks(): void {}\n`;
  if (coded.length > 0) lines.push(`import { register } from '${registerFrom}';`);
  if (behaviours.length > 0) lines.push(`import { registerBehaviour } from '${definition.library === undefined ? importSpecifier(from, webBehaviours()) : './release'}';`);
  for (const card of coded) {
    const source = resolve(definition.root, dirname(card.file), card.targets?.['web'] ?? '');
    lines.push(`import { ${elementExport(card.name)} } from '${importSpecifier(from, source)}';`);
  }
  for (const card of behaviours) {
    const source = resolve(definition.root, dirname(card.file), card.targets?.['web'] ?? '');
    lines.push(`import { behaviour as ${behaviourExport(card.name)} } from '${importSpecifier(from, source)}';`);
  }
  lines.push('', '/** Registers every coded block and behaviour of this definition. Call it once, before the blocks are defined. Safe to call again. */', 'export function registerOwnBlocks(): void {');
  for (const card of coded) lines.push(`  register({ name: '${card.name}', element: ${elementExport(card.name)} });`);
  for (const card of behaviours) lines.push(`  registerBehaviour(${behaviourExport(card.name)});`);
  lines.push('}', '');
  return lines.join('\n');
}

/** The address an owner's code is served from: stable, so a page can warm it and a registry can serve it. */
export const ownerChunkAddress = (owner: string): string => `/owners/${owner}.js`;

/** The owners that have code for the web, by name. */
function codedOwners(definition: Definition): Owner[] {
  return Object.values(definition.owners)
    .filter(owner => owner.code?.['web'] !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

/**
 * One owner's code as a module of its own: the TypeScript written as plain JavaScript, nothing bundled in. It is the file
 * served at `ownerChunkAddress`. It must import nothing relative, since it stands alone at its address. Undefined for an
 * owner with no web code or no file.
 */
export function ownerCode(definition: Definition, name: string): string | undefined {
  const owner = Object.hasOwn(definition.owners, name) ? definition.owners[name] : undefined;
  const file = owner?.code?.['web'];
  if (owner === undefined || file === undefined) return undefined;
  // The file must be a script that stays inside the definition. The path is followed to the real file first, so a link out is no way round.
  if (typeof file !== 'string' || !/\.(?:js|ts|tsx|mjs)$/.test(file)) return undefined;
  try {
    const path = resolve(definition.root, dirname(owner.file), file);
    const code = readCode(path, [realpathSync.native(definition.root)]);
    if (code === undefined || 'why' in code) return undefined;
    return plainScript(code.text, code.real.endsWith('.tsx') ? 'tsx' : code.real.endsWith('.ts') ? 'ts' : 'js');
  } catch {
    return undefined;
  }
}

/**
 * The code of each owner that has some. An owner's code is written once, as its own file at a stable address, and
 * `chunks` names that address. A page warms an owner by downloading that file at idle without running it, and activating
 * the owner imports the very same address, so the browser does not download it twice.
 */
export function webOwners(definition: Definition): string {
  const coded = codedOwners(definition).filter(owner => ownerCode(definition, owner.name) !== undefined);
  const lines = [`// ${GENERATED_NOTE}`, '// The code of each owner of state that has some. Loaded when the owner activates, never before.'];
  lines.push("/** Where each owner's code is served from, to warm it and to load it. */", 'export const chunks: Record<string, string> = {');
  for (const owner of coded) lines.push(`  ${JSON.stringify(owner.name)}: ${JSON.stringify(ownerChunkAddress(owner.name))},`);
  lines.push('};', '', 'export const modules: Record<string, () => Promise<unknown>> = {');
  // The address is a value, so the bundler leaves the import alone and the browser fetches it from the site, or from the registry.
  for (const owner of coded) lines.push(`  ${JSON.stringify(owner.name)}: () => import(/* webpackIgnore: true */ /* @vite-ignore */ chunks[${JSON.stringify(owner.name)}] as string),`);
  lines.push('};', '');
  return lines.join('\n');
}

/**
 * For a definition built on a released library: the release's core, re-exported from inside the output folder, so its code
 * and the generated files reach it the same way. The core only, never the package's root, which loads every atom: a site
 * that registers one atom of its own loads that one and the ones its pages use (issue 351). It is the copy `web/blocks.js`
 * takes the atoms from.
 */
export function releaseReexport(definition: Definition, outDir: string): string | undefined {
  if (definition.library === undefined) return undefined;
  const copy = releaseCopy(definition, outDir);
  const from = copy.useName ? `${copy.packageName}/core` : importPath(join(outDir, 'web'), join(copy.root, 'web', 'core.js'));
  return `// ${GENERATED_NOTE}\n// Where this definition finds the release. Its own code can import from here, so the release need not resolve from the definition folder.\nexport * from '${from}';\n`;
}

/**
 * The coded blocks the definition's pages use, at any depth: inside composites, and the blocks a coded block's own code makes
 * (its `madeFrom`). Sorted by name. This is what a site needs to load, and nothing more.
 */
export function usedBlocks(definition: Definition): string[] {
  // A site fixed at build time also loads what it keeps by name, and what its own code draws (0089).
  if (definition.manifest.fixedAtBuild) return [...reach(definition).names].filter(name => definition.entries[name]?.kind === 'coded').sort();
  const seen = new Set<string>();
  const visit = (name: string): void => {
    if (seen.has(name)) return;
    seen.add(name);
    const card = definition.entries[name];
    if (card === undefined) return;
    for (const inner of usedNames(card.composition)) visit(inner);
    for (const inner of card.madeFrom ?? []) visit(inner);
  };
  for (const card of Object.values(definition.entries)) if (isPage(card)) visit(card.name);
  return [...seen].filter(name => definition.entries[name]?.kind === 'coded').sort();
}

/**
 * The base behaviours the definition's pages list on their atoms, at any depth (0225). Sorted by name. Only a library's own:
 * the definition's are registered by `web/registered.ts`.
 */
export function usedBehaviours(definition: Definition): string[] {
  const names = new Set<string>();
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    // A prop's value may hold a key of that name too, which is no list of behaviours.
    const listed = (value as { behaviours?: unknown }).behaviours;
    if (!Array.isArray(value) && Array.isArray(listed)) for (const one of listed) names.add(String((one as { use?: unknown } | null)?.use));
    for (const inner of Object.values(value)) walk(inner);
  };
  const seen = new Set<string>();
  const visit = (name: string): void => {
    const card = ownValue(definition.entries, name);
    if (card === undefined || seen.has(name)) return;
    seen.add(name);
    walk(card.composition);
    for (const inner of usedNames(card.composition)) visit(inner);
    for (const inner of card.madeFrom ?? []) visit(inner);
  };
  // A site fixed at build time also loads what it keeps by name, and what its own code draws (0089).
  if (definition.manifest.fixedAtBuild) for (const name of reach(definition).behaviours) names.add(name);
  else for (const card of Object.values(definition.entries)) if (isPage(card)) visit(card.name);
  return [...names].filter(name => definition.locked.includes(name) && Object.hasOwn(definition.behaviours ?? {}, name)).sort();
}

/** The files of helpers a definition uses that a release keeps out of its core (0284), by the helpers named anywhere in it. */
export function usedHelperFiles(definition: Definition): string[] {
  const names = new Set<string>();
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    if (typeof (value as { via?: unknown }).via === 'string') names.add((value as { via: string }).via);
    for (const inner of Object.values(value)) walk(inner);
  };
  // A card of the library is used only when a page reaches it. What a site registered itself is all counted.
  const used = new Set(usedBlocks(definition));
  for (const card of Object.values(definition.entries)) if (isPage(card) || used.has(card.name) || !definition.locked.includes(card.name)) walk(card.composition);
  for (const [name, card] of Object.entries(definition.helpers)) if (!SHIPPED_HELPERS.includes(name)) walk(card);
  return Object.keys(HELPER_FILES).filter(file => HELPER_FILES[file]?.some(name => names.has(name)));
}

/**
 * For a definition built on a released library: the library's blocks its pages use, as imports of the library's own block
 * modules. A site imports this file and the release's `web/core.js`, and loads only what its pages draw.
 */
export function libraryBlocksFile(definition: Definition, outDir: string): string | undefined {
  const library = definition.manifest.library;
  if (library === undefined) return undefined;
  const from = join(outDir, 'web');
  const used = usedBlocks(definition).filter(name => definition.locked.includes(name));
  const copy = releaseCopy(definition, outDir);
  // A release from before 0225 has every behaviour in its core, and no file of one to import.
  const behaviours = existsSync(join(copy.root, 'web', 'behaviours')) ? usedBehaviours(definition) : [];
  const behaviour = (name: string): string =>
    copy.useName ? `${copy.packageName}/behaviours/${name}` : importPath(from, join(copy.root, 'web', 'behaviours', `${name}.js`));
  // Each block file registers with the runtime beside it. So the blocks are taken from the copy of the release the app's
  // own import of the package reaches, and the page has one runtime (#125).
  const target = (name: string): string =>
    copy.useName ? `${copy.packageName}/blocks/${name}` : importPath(from, join(copy.root, 'web', 'blocks', `${name}.js`));
  // A release from before 0284 has every helper in its core.
  const helpers = existsSync(join(copy.root, 'web', 'helpers')) ? usedHelperFiles(definition) : [];
  const helper = (name: string): string => (copy.useName ? `${copy.packageName}/helpers/${name}` : importPath(from, join(copy.root, 'web', 'helpers', `${name}.js`)));
  return [
    `// ${GENERATED_NOTE}`,
    `// The ${used.length} blocks of the library that this definition's pages use. Importing each one registers it.`,
    ...copy.note.map(line => `// ${line}`),
    ...used.map(name => `import '${target(name)}';`),
    ...(behaviours.length === 0 ? [] : [`// The ${behaviours.length} behaviours those pages use.`, ...behaviours.map(name => `import '${behaviour(name)}';`)]),
    ...(helpers.length === 0 ? [] : ['// The helpers those pages use that are not in the core.', ...helpers.map(name => `import '${helper(name)}';`)]),
    '',
  ].join('\n');
}

/** A library generate will not write a site against. Nothing is written when it is raised. */
export class GenerateRefusal extends Error {}

/** The copy of the release a definition's blocks are taken from, and why. */
interface ReleaseCopy {
  /** The release folder: the one that holds `web/` and `library/`. */
  readonly root: string;
  /** The package name the release is installed under. */
  readonly packageName: string;
  /** Import the blocks by the package's name, so they reach exactly what the app's import of the package reaches. */
  readonly useName: boolean;
  /** Lines for the generated file, saying where the blocks come from. */
  readonly note: string[];
}

/**
 * Finds which copy of the release the blocks must come from. A site may keep the release in its own folder (the
 * `library` in `inregister.json` is inside it) and also have it installed as a package, which is where the app imports
 * the core from. Each copy has its own runtime, and a block registers with the runtime of its own copy, so the blocks
 * must come from the copy the app imports. When the package is installed beside the generated files, that is the
 * installed one. A different version there is refused: its cards are not the ones the definition was checked against.
 */
function releaseCopy(definition: Definition, outDir: string): ReleaseCopy {
  const vendored = resolve(definition.root, definition.manifest.library ?? '', '..');
  const packageName = definition.library?.package;
  const local = (note: string[]): ReleaseCopy => ({ root: vendored, packageName: packageName ?? '', useName: false, note });
  if (packageName === undefined) return local([]);
  const installed = installedRelease(packageName, join(outDir, 'web'));
  if (installed === undefined) {
    const core = importPath(join(outDir, 'web'), join(vendored, 'web', 'core.js'));
    return local([`${packageName} is not installed here, so the blocks come from the library's own folder.`, `Import the core from that same folder (${core}), or the blocks register with a runtime the page does not use.`]);
  }
  const same = realPath(installed.root) === realPath(vendored);
  if (!same && installed.version !== definition.library?.version) throw new GenerateRefusal(twoCopies(definition, vendored, installed));
  const useName = installed.exportsBlocks;
  return {
    root: same ? vendored : installed.root,
    packageName,
    useName,
    note: [
      same
        ? `The library is the installed ${packageName}, so the blocks and the core are one copy.`
        : `The library and the installed ${packageName} are two copies of ${installed.version}. The blocks come from the installed one, the copy the app's import of ${packageName}/core reaches.`,
    ],
  };
}

/** The installed release, as found from a folder the way a bundler finds a package. Undefined when it is not installed there. */
function installedRelease(packageName: string, from: string): { root: string; version: string; exportsBlocks: boolean } | undefined {
  let file: string;
  try {
    file = createRequire(join(from, 'blocks.js')).resolve(`${packageName}/package.json`);
  } catch {
    return undefined;
  }
  try {
    const pack = JSON.parse(readFileSync(file, 'utf8')) as { version?: unknown; exports?: Record<string, unknown> };
    return { root: dirname(file), version: typeof pack.version === 'string' ? pack.version : 'unknown', exportsBlocks: pack.exports?.['./blocks/*'] !== undefined };
  } catch {
    return undefined;
  }
}

function realPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/** What generate says when the library and the installed package are two different releases, with the two ways to fix it. */
function twoCopies(definition: Definition, vendored: string, installed: { root: string; version: string }): string {
  const name = definition.library?.package ?? '';
  const shown = (path: string): string => relative(process.cwd(), path) || '.';
  const site = installed.root.includes(`${sep}node_modules${sep}`) ? installed.root.slice(0, installed.root.lastIndexOf(`${sep}node_modules${sep}`)) : process.cwd();
  const fileSpec = relative(site, vendored).split(sep).join('/');
  return [
    `The library in inregister.json is release ${definition.library?.version ?? 'unknown'} at ${shown(vendored)}, but the app imports ${name} ${installed.version} from ${shown(installed.root)}.`,
    'These are two copies of the runtime. The blocks would register with one and the page would draw with the other, so no block would draw.',
    'Fix it in one of two ways:',
    `  - point "library" at the installed copy: "library": "${importPath(definition.root, join(installed.root, 'library'))}"`,
    `  - or install the folder the library is in as the package, so there is one copy: "${name}": "file:${fileSpec.startsWith('.') ? fileSpec : `./${fileSpec}`}" in package.json, then install again.`,
    'See "Point library at a release in your own folder" in docs/using-in-a-site.md.',
    'Nothing was written.',
  ].join('\n');
}

/** Tells Tailwind to read the class names in web code that sits in a folder named in `registerFrom`. */
export function webSources(definition: Definition, outDir: string): string {
  const from = join(outDir, 'web');
  const folders = (definition.manifest.registerFrom ?? []).map(folder => importPath(from, resolve(definition.root, folder)));
  return `/* ${GENERATED_NOTE} */\n${folders.map(folder => `@source "${folder}";\n`).join('')}`;
}

/** The blocks a composition places, not its atoms, each once and sorted (0066). Left out when it places none. */
function holdsOf(definition: Definition, card: Definition['entries'][string]): { holds?: string[] } {
  if (card.kind !== 'composition') return {};
  const blocks = [...new Set(usedNames(card.composition))].filter(name => definition.entries[name]?.level === 'block').sort();
  return blocks.length === 0 ? {} : { holds: blocks };
}

/** The shared list on its own: what exists, what it is also called, who can draw it, and what was left out on purpose. */
export function sharedList(definition: Definition): SharedList {
  const able = drawableTargets(definition);
  const owners = aliasOwners(definition);
  return {
    note: GENERATED_NOTE,
    targets: knownTargets(definition),
    entries: Object.values(definition.entries).map(card => ({
      name: card.name,
      // A name that another block now has, or that a block of the definition claims over a released one, is not offered twice.
      aliases: (Array.isArray(card.aliases) ? card.aliases : []).filter((alias: string) => definition.entries[alias] === undefined && owners.get(alias) === card.name),
      level: card.level,
      purpose: card.purpose,
      kind: card.kind,
      targets: able[card.name] ?? [],
      ...(card.madeFrom === undefined ? {} : { madeFrom: [...card.madeFrom] }),
      ...holdsOf(definition, card),
      ...(card.builtOn === undefined ? {} : { builtOn: card.builtOn }),
      ...(card.control === undefined ? {} : { control: card.control }),
      ...(card.remakes === undefined ? {} : { remakes: [...card.remakes] }),
      print: printDefault(definition, card.name),
      text: Object.keys(card.text ?? {}),
      props: card.props?.properties === undefined ? [] : Object.keys(card.props.properties),
      slots: [...(card.slots ?? [])],
      events: Object.keys(card.events ?? {}),
    })),
    leftOut: definition.leftOut.map(item => ({ name: item.name, aliases: [...(item.aliases ?? [])], reason: item.reason, instead: item.instead, use: [...(item.use ?? [])] })),
    behaviours: Object.values(definition.behaviours ?? {})
      .sort((a, b) => a.name.localeCompare(b.name, 'en'))
      .map(card => ({
        name: card.name,
        aliases: [...(card.aliases ?? [])],
        purpose: card.purpose,
        reads: Object.keys(card.reads ?? {}),
        raises: Object.keys(card.raises ?? {}),
        keys: [...(card.keys ?? [])],
        aria: Object.entries(card.aria ?? {}).flatMap(([place, attributes]) => attributes.map(attribute => `${place}: ${attribute}`)),
        wcag: (card.wcag ?? []).map(met => `${met.criterion} ${met.name}`),
      })),
  };
}

/**
 * The atoms' stylesheet of a site fixed at build time: the release's own, without the rules only left-out atoms ask for.
 * Undefined for a definition with no released library, whose stylesheet its own build makes.
 */
function fixedStylesheet(definition: Definition, outDir: string, reached: Reach, bundle: Record<string, unknown>, whole: Record<string, unknown>, say: (line: string) => void): string | undefined {
  if (definition.library === undefined) return undefined;
  const web = join(releaseCopy(definition, outDir).root, 'web');
  const sheet = join(web, 'ir-atoms.css');
  const core = join(web, 'core.js');
  const file = (name: string): string => join(web, 'blocks', `${name}.js`);
  const atoms = [...reached.names].filter(name => definition.locked.includes(name) && definition.entries[name]?.kind === 'coded');
  const missing = [sheet, core, ...atoms.map(file)].find(path => !existsSync(path));
  if (missing !== undefined) throw new GenerateRefusal(`"fixedAtBuild" in inregister.json needs the release's built files, and ${missing} is not there. Point "library" at a whole release, or take "fixedAtBuild" out. Nothing was written.`);
  // The site's own atoms may write the release's class names too.
  const own = [...reached.names].filter(name => !definition.locked.includes(name)).map(name => definition.sources[name]?.['web'] ?? '');
  const ownCode = own.join('\n').replaceAll('\\', '');
  const kept = [codeOf([core, ...atoms.map(file)]), ownCode].join('\n');
  // Which settings each class needs (0221). A release without the list keeps every class of a kept atom.
  const list = join(web, 'ir-atoms.needs.json');
  let never: ((name: string) => boolean) | undefined;
  if (existsSync(list)) {
    const needs = JSON.parse(readFileSync(list, 'utf8')) as ClassNeeds;
    // A mix of three or more settings may be one the list never drew, so each the site gives is drawn now.
    const drawn = drawMixes(definition.library.version, whole, siteMixes(definition, bundle));
    if (drawn.whole.size > 0) say(`Kept every class of ${[...drawn.whole].sort().join(', ')}: a use gives three or more settings with values that cannot all be drawn here.`);
    const classes = new Set([...drawn.classes, ...[...drawn.whole].flatMap(atom => Object.values(needs.atoms[atom] ?? {}).flat())]);
    never = neverWritten(needs, settingsGiven(definition, bundle, reached, kept, ownCode, needs), atoms, ownCode, classes);
  }
  return trimStylesheet(withScreens(readFileSync(sheet, 'utf8'), definition.manifest.screens), kept, codeOf([core, ...definition.locked.map(file)]), never);
}

/**
 * The name the atoms' stylesheet is written under. A site that moves a screen step (0220) has a sheet of its own, so it takes
 * a name of its own, from its text: a cache that holds the release's, or an older one, is not asked for it.
 */
export function atomsSheetName(css: string, definition: Definition): string {
  return movesScreens(definition.manifest.screens) ? `ir-atoms.screens-${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css` : 'ir-atoms.css';
}

/**
 * The atoms' stylesheet with this site's screen widths (0220), for a site that moves a step and is not fixed at build time.
 * Nothing when it moves none: the release's own sheet is the one to load, byte for byte.
 */
function movedStylesheet(definition: Definition, outDir: string, say: (line: string) => void): OutputFile[] {
  if (!movesScreens(definition.manifest.screens)) return [];
  if (definition.library === undefined) {
    say(`"screens" in inregister.json moves a screen step. The brand stylesheet and the registry use these widths. Your own build makes the atoms stylesheet, so pass what it built through withScreens from @inregister/definition, once.`);
    return [];
  }
  const sheet = join(releaseCopy(definition, outDir).root, 'web', 'ir-atoms.css');
  if (!existsSync(sheet)) throw new GenerateRefusal(`"screens" in inregister.json needs the release's ir-atoms.css, and ${sheet} is not there. Point "library" at a whole release, or take "screens" out. Nothing was written.`);
  const css = withScreens(readFileSync(sheet, 'utf8'), definition.manifest.screens);
  const name = atomsSheetName(css, definition);
  say(`"screens" moves a screen step: load web/${name} from this folder in place of the release's ir-atoms.css. Its name changes when the widths do.`);
  return [{ path: `web/${name}`, content: css }];
}

/** The files a site fixed at build time gets in place of the whole ones, and what is said about them (0089). */
function fixedAtBuild(definition: Definition, outDir: string, whole: Record<string, unknown>, say: (line: string) => void): { bundle: Record<string, unknown>; types: Definition; files: OutputFile[] } {
  const reached = reach(definition);
  const bundle = fixedBundle(whole, reached);
  const mistakes = leftOutByMistake(whole, bundle, reached);
  if (mistakes.length > 0) throw new GenerateRefusal(`Fixed at build time: ${mistakes.join(', ')} would be left out and is still asked for. This is a fault in InRegisterAi. Take "fixedAtBuild" out of inregister.json and report it. Nothing was written.`);
  const css = fixedStylesheet(definition, outDir, reached, bundle, whole, say);
  say(`Fixed at build time (fixedAtBuild): web/definition.json holds ${reached.names.size} of ${Object.keys(definition.entries).length} cards. The shared list still holds them all.`);
  say('This is experimental, and may change or go. Following a registry live is the normal way. This site follows none, so a change of a word or a brand needs a new build too.');
  say(
    css === undefined
      ? 'No stylesheet was trimmed: this definition has no released library, so its own build makes the stylesheet.'
      : `Import web/${atomsSheetName(css, definition)} from this folder in place of the release's. It leaves out classes only other atoms write.`,
  );
  say('Kept whole: words, content, icons, images, brands and the runtime (web/core.js), since code and binds can ask for any of them.');
  for (const why of reached.unknown) say(`Also, ${why}.`);
  say('An atom you place in code of your own, and on no page, must be named: "fixedAtBuild": { "keep": [...] }.');
  return {
    bundle,
    types: { ...definition, entries: Object.fromEntries(Object.entries(definition.entries).filter(([name]) => reached.names.has(name))) },
    files: css === undefined ? [] : [{ path: `web/${atomsSheetName(css, definition)}`, content: css }],
  };
}

/**
 * The `ir:` classes the site's own atoms write that the release's stylesheet has no rule for. A release compiles only the
 * product's own classes, so these draw with no CSS. A registry run from source builds them; `generate` cannot.
 */
export function classesWithoutRules(definition: Definition, outDir: string): string[] {
  if (definition.library === undefined) return [];
  const sheet = join(releaseCopy(definition, outDir).root, 'web', 'ir-atoms.css');
  if (!existsSync(sheet)) return [];
  const css = readFileSync(sheet, 'utf8').replaceAll('\\', '');
  const written = Object.entries(definition.sources)
    .filter(([name]) => !definition.locked.includes(name))
    .flatMap(([, targets]) => [...(targets['web'] ?? '').matchAll(/(?<![\w-])ir:[^\s'"`;,{}$]+(?![^\s'"`;,{}]*\$\{)/g)].map(found => found[0]));
  const ruled = (name: string): boolean => {
    for (let at = css.indexOf(`.${name}`); at !== -1; at = css.indexOf(`.${name}`, at + 1)) if (!/[\w%/.-]/.test(css[at + name.length + 1] ?? '')) return true;
    return false;
  };
  return [...new Set(written)].filter(name => !ruled(name)).sort();
}

/** The hashes of what was built (0124), so a running site fetches only the pieces that differ. A fixed site has none. */
function indexOfBuild(whole: Record<string, unknown>): PieceIndex {
  return { pieces: Object.fromEntries(Object.entries(piecesOf(whole)).map(([name, piece]) => [name, piece.hash])) };
}

export function webFiles(definition: Definition, outDir: string, options: { fontBase?: string; say?: (line: string) => void } = {}): OutputFile[] {
  const { manifest, words } = definition;
  const whole = { note: GENERATED_NOTE, ...webBundle(definition, options) };
  const unruled = classesWithoutRules(definition, outDir);
  if (unruled.length > 0) {
    options.say?.(`warning: your own atoms write ${unruled.length === 1 ? 'a class' : 'classes'} the release's stylesheet has no rule for, so ${unruled.length === 1 ? 'it draws' : 'they draw'} with no CSS: ${unruled.join(', ')}. Set the look on the element's style with a brand setting, such as style.gap = 'var(--space-2)', or add the rule to your site's own CSS. See docs/blocks-guide.md, "A site's own atom".`);
  }
  const silent = codedOwners(definition).filter(owner => ownerCode(definition, owner.name) === undefined).map(owner => `"${owner.name}"`);
  if (silent.length > 0) {
    options.say?.(`warning: the web code of ${silent.length === 1 ? 'the owner' : 'the owners'} ${silent.join(', ')} was left out, so it never runs. It must be a .js, .mjs, .ts or .tsx file inside the definition folder, and it must parse.`);
  }
  const fixed = manifest.fixedAtBuild ? fixedAtBuild(definition, outDir, whole, options.say ?? (() => undefined)) : undefined;
  const files: OutputFile[] = [
    { path: 'web/brands.css', content: brandStylesheet(definition, options) },
    // A fixed build is read by the page alone, so it is written with no space in it.
    { path: 'web/definition.json', content: `${fixed === undefined ? JSON.stringify({ ...whole, index: indexOfBuild(whole) }, null, 2) : JSON.stringify(fixed.bundle)}\n` },
    ...(fixed?.files ?? movedStylesheet(definition, outDir, options.say ?? (() => undefined))),
    // The same plan the registry serves live as its `plan` key, so a site can start from a file and follow the key.
    { path: 'web/plan.json', content: `${JSON.stringify(planOf(definition), null, 2)}\n` },
    { path: 'tokens/tokens.json', content: `${JSON.stringify({ note: GENERATED_NOTE, brands: resolvedTokens(definition) }, null, 2)}\n` },
    // The shared list on its own: what exists, for people and AI tools to look things up in.
    { path: 'registry/shared-list.json', content: `${JSON.stringify(sharedList(definition), null, 2)}\n` },
    // The one list of registrations for the web, and the folders outside the product that Tailwind must read.
    { path: 'web/registered.ts', content: webRegistrations(definition, outDir) },
    { path: 'web/sources.css', content: webSources(definition, outDir) },
    { path: 'web/owners.ts', content: webOwners(definition) },
    // Each owner's code, alone, at the address its page warms it from.
    ...codedOwners(definition).flatMap(owner => {
      const code = ownerCode(definition, owner.name);
      return code === undefined ? [] : [{ path: `web${ownerChunkAddress(owner.name)}`, content: code }];
    }),
    // Types so a block's element type-checks in a React app.
    // A site fixed at build time types only what it loads, so an element it left out fails its type check.
    { path: 'web/jsx.d.ts', content: jsxTypes(fixed?.types ?? definition) },
  ];
  for (const language of manifest.languages) {
    files.push({ path: `web/words.${language}.json`, content: `${JSON.stringify(words[language] ?? {}, null, 2)}\n` });
  }
  // The font files a brand uses, byte for byte, under the hash that names them. Served as they are, they never change.
  const written = new Set<string>();
  for (const font of usedFonts(definition).values()) {
    for (const face of font.faces) {
      const stored = Object.hasOwn(definition.assetFiles, face.file) ? definition.assetFiles[face.file] : undefined;
      if (stored === undefined || written.has(face.file)) continue;
      written.add(face.file);
      files.push({ path: `web/assets/files/${face.file}.woff2`, content: new Uint8Array(readFileSync(stored.path)) });
    }
  }
  const release = releaseReexport(definition, outDir);
  if (release !== undefined) files.push({ path: 'web/release.ts', content: release });
  files.push(...imageFiles(definition));
  const libraryBlocks = libraryBlocksFile(definition, outDir);
  if (libraryBlocks !== undefined) files.push({ path: 'web/blocks.js', content: libraryBlocks });
  return files;
}
