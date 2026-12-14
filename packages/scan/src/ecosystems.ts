import type { Attr } from './markup.ts';

/**
 * Everything the scanner knows about one frontend ecosystem or another, in one place, as data.
 * Adding an ecosystem is adding rows here: its file extensions, the template syntax that is not markup,
 * how it spells an event and a bound attribute, and which of its names are structure and not controls.
 * Nothing else in the scanner names an ecosystem.
 */

/** How a file is read. `jsx` knows `{...}` values and components. `template` is HTML with holes. `embedded` looks for templates inside script. */
export type ReadMode = 'jsx' | 'template' | 'embedded';

/**
 * A kind of template syntax that is not markup, which the reader treats as opaque:
 * `mustache` is `{{ }}` and its relatives, `statement` is `{% %}`, `comment` is `{# #}`, `raw` is `{!! !!}`,
 * `php` is `<?php ?>` and `<?= ?>`, `percent` is `<% %>`, `dollar` is `${ }`,
 * and `at` is `@name(...)`, `@name { }` blocks and `@Model.Value` (Angular, Razor, Blade).
 */
export type HoleKind = 'mustache' | 'statement' | 'comment' | 'raw' | 'php' | 'percent' | 'dollar' | 'at';

export interface Ecosystem {
  readonly id: string;
  readonly label: string;
  /** File endings, longest match wins, so `.blade.php` beats `.php`. */
  readonly extensions: readonly string[];
  readonly mode: ReadMode;
  readonly holes: readonly HoleKind[];
  /** A `---` fenced block at the top that is code, not markup (Astro). */
  readonly frontmatter?: boolean;
  /** A script file, whose comments are script comments and whose markup is inside code. */
  readonly scriptFile?: boolean;
}

export const ECOSYSTEMS: readonly Ecosystem[] = [
  { id: 'react', label: 'React (JSX)', extensions: ['.tsx', '.jsx'], mode: 'jsx', holes: [], scriptFile: true },
  { id: 'javascript', label: 'JavaScript', extensions: ['.js'], mode: 'jsx', holes: [], scriptFile: true },
  { id: 'typescript', label: 'TypeScript', extensions: ['.ts'], mode: 'embedded', holes: [], scriptFile: true },
  { id: 'vue', label: 'Vue', extensions: ['.vue'], mode: 'template', holes: ['mustache'] },
  { id: 'svelte', label: 'Svelte', extensions: ['.svelte'], mode: 'jsx', holes: [] },
  { id: 'astro', label: 'Astro', extensions: ['.astro'], mode: 'jsx', holes: [], frontmatter: true },
  { id: 'html', label: 'HTML', extensions: ['.html', '.htm'], mode: 'template', holes: ['mustache', 'statement', 'comment'] },
  { id: 'angular', label: 'Angular', extensions: [], mode: 'template', holes: ['mustache', 'at'] },
  { id: 'htmx', label: 'htmx', extensions: [], mode: 'template', holes: ['mustache', 'statement', 'comment'] },
  { id: 'stimulus', label: 'Stimulus', extensions: [], mode: 'template', holes: ['mustache', 'statement', 'comment'] },
  { id: 'blade', label: 'Blade (Laravel)', extensions: ['.blade.php'], mode: 'template', holes: ['comment', 'mustache', 'raw', 'php', 'at'] },
  { id: 'php', label: 'PHP', extensions: ['.php', '.phtml'], mode: 'template', holes: ['php'] },
  { id: 'twig', label: 'Twig', extensions: ['.twig'], mode: 'template', holes: ['mustache', 'statement', 'comment'] },
  { id: 'erb', label: 'ERB (Rails)', extensions: ['.erb'], mode: 'template', holes: ['percent'] },
  { id: 'ejs', label: 'EJS', extensions: ['.ejs'], mode: 'template', holes: ['percent'] },
  { id: 'jinja', label: 'Jinja and Django', extensions: ['.jinja', '.jinja2', '.j2'], mode: 'template', holes: ['mustache', 'statement', 'comment'] },
  { id: 'nunjucks', label: 'Nunjucks', extensions: ['.njk', '.nunjucks'], mode: 'template', holes: ['mustache', 'statement', 'comment'] },
  { id: 'handlebars', label: 'Handlebars and Mustache', extensions: ['.hbs', '.handlebars', '.mustache'], mode: 'template', holes: ['mustache'] },
  { id: 'go-template', label: 'Go templates', extensions: ['.gohtml', '.tmpl'], mode: 'template', holes: ['mustache'] },
  { id: 'liquid', label: 'Liquid', extensions: ['.liquid'], mode: 'template', holes: ['mustache', 'statement'] },
  { id: 'razor', label: 'Razor (ASP.NET)', extensions: ['.cshtml'], mode: 'template', holes: ['at'] },
  { id: 'blazor', label: 'Blazor', extensions: ['.razor'], mode: 'template', holes: ['at'] },
  { id: 'heex', label: 'Phoenix HEEx', extensions: ['.heex', '.leex', '.eex'], mode: 'jsx', holes: ['percent'] },
  { id: 'jsp', label: 'JSP', extensions: ['.jsp'], mode: 'template', holes: ['percent', 'dollar'] },
  // The two below have no file ending of their own. A script file holds them as a template string.
  { id: 'lit', label: 'Lit (html template)', extensions: [], mode: 'template', holes: ['dollar'] },
  { id: 'angular-inline', label: 'Angular (inline template)', extensions: [], mode: 'template', holes: ['mustache', 'at'] },
];

/** A file ending the scanner has no reader for. A scan lists these files as skipped, so a zero is never silent. */
export const UNREADABLE: readonly { readonly id: string; readonly label: string; readonly extensions: readonly string[] }[] = [
  { id: 'pug', label: 'Pug', extensions: ['.pug', '.jade'] },
  { id: 'haml', label: 'Haml and Slim', extensions: ['.haml', '.slim'] },
  { id: 'freemarker', label: 'FreeMarker and Velocity', extensions: ['.ftl', '.vm'] },
  { id: 'mdx', label: 'MDX', extensions: ['.mdx'] },
  { id: 'marko', label: 'Marko', extensions: ['.marko'] },
];

/** The ecosystem a `.html` file is, when what is written in it says so. The first row that matches wins. */
export const SNIFFS: readonly { readonly ecosystem: string; readonly test: RegExp }[] = [
  { ecosystem: 'angular', test: /\*ng(?:If|For|Switch)|\(click\)|\[\(ngModel\)\]|\[attr\.|(?:^|\s)@(?:if|for|switch|defer)\s*\(/ },
  { ecosystem: 'htmx', test: /\bhx-(?:get|post|put|patch|delete|trigger|on)\b/ },
  { ecosystem: 'stimulus', test: /\bdata-(?:controller|action)=/ },
  { ecosystem: 'jinja', test: /\{%[\s\S]*?%\}/ },
];

export function ecosystemById(id: string): Ecosystem | undefined {
  return ECOSYSTEMS.find(row => row.id === id);
}

/** The ecosystem a file belongs to by its name, or `null` when the scanner has no reader for it. */
export function ecosystemOfFile(name: string): Ecosystem | null {
  const lower = name.toLowerCase();
  let best: { row: Ecosystem; length: number } | null = null;
  for (const row of ECOSYSTEMS) {
    for (const ending of row.extensions) {
      if (lower.endsWith(ending) && (best === null || ending.length > best.length)) best = { row, length: ending.length };
    }
  }
  return best === null ? null : best.row;
}

/** The ecosystem a file with no reader is, so a scan can say it was skipped. */
export function unreadableOfFile(name: string): { readonly id: string; readonly label: string } | null {
  const lower = name.toLowerCase();
  return UNREADABLE.find(row => row.extensions.some(ending => lower.endsWith(ending))) ?? null;
}

/** Every file ending the scanner reads, for the file walk. */
export const READ_ENDINGS: readonly string[] = ECOSYSTEMS.flatMap(row => row.extensions);
/** Every file ending the scanner lists but cannot read. */
export const UNREADABLE_ENDINGS: readonly string[] = UNREADABLE.flatMap(row => row.extensions);

/** A script file that holds a template as a string. The row says which ecosystem it is and where the string opens. */
export const EMBEDDED: readonly { readonly ecosystem: string; readonly open: RegExp }[] = [
  { ecosystem: 'lit', open: /(?<![\w$.])html\s*`/g },
  { ecosystem: 'angular-inline', open: /\btemplate\s*:\s*[`"']/g },
];

// ---------------------------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------------------------

export type EventKind = 'click' | 'key';

const EVENT_NAMES: Readonly<Record<EventKind, string>> = {
  click: 'click',
  key: 'key(?:down|up|press)',
};

/**
 * How each ecosystem spells "when this event happens", as the start of an attribute name.
 * `{event}` stands for the event, such as `click` or `keydown`. A modifier may follow, as in `@keydown.enter`.
 * Names are matched without regard to case, so `onClick` and `onclick` are one row.
 */
export const EVENT_FORMS: readonly { readonly ecosystem: string; readonly form: string }[] = [
  { ecosystem: 'html and react', form: 'on{event}' },
  { ecosystem: 'vue, alpine and lit', form: '@{event}' },
  { ecosystem: 'vue', form: 'v-on:{event}' },
  { ecosystem: 'angular', form: '({event}' },
  { ecosystem: 'angularjs', form: 'ng-{event}' },
  { ecosystem: 'svelte', form: 'on:{event}' },
  { ecosystem: 'alpine', form: 'x-on:{event}' },
  { ecosystem: 'livewire', form: 'wire:{event}' },
  { ecosystem: 'heex', form: 'phx-{event}' },
  { ecosystem: 'heex', form: 'phx-window-{event}' },
  { ecosystem: 'blazor', form: '@on{event}' },
  { ecosystem: 'htmx', form: 'hx-on:{event}' },
  { ecosystem: 'htmx', form: 'hx-on::{event}' },
  { ecosystem: 'datastar', form: 'data-on-{event}' },
  { ecosystem: 'datastar', form: 'data-on:{event}' },
];

const escapeText = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function formPattern(form: string, kind: EventKind): RegExp {
  const [before = '', after = ''] = form.split('{event}');
  return new RegExp(`^${escapeText(before)}(?:${EVENT_NAMES[kind]})(?:capture)?${escapeText(after)}(?![a-z])`, 'i');
}

const FORM_PATTERNS: Readonly<Record<EventKind, readonly RegExp[]>> = {
  click: EVENT_FORMS.map(row => formPattern(row.form, 'click')),
  key: EVENT_FORMS.map(row => formPattern(row.form, 'key')),
};

/** What an event rule looks at: an element's name and its attributes. */
export interface ElementShape {
  readonly name: string;
  readonly attrs: readonly Attr[];
}

const valueOf = (shape: ElementShape, name: string): string | null => shape.attrs.find(attr => attr.name.toLowerCase() === name)?.value ?? null;
const has = (shape: ElementShape, name: string): boolean => shape.attrs.some(attr => attr.name.toLowerCase() === name);

const HTMX_REQUESTS = ['hx-get', 'hx-post', 'hx-put', 'hx-patch', 'hx-delete'];
const TYPES_INTO = new Set(['input', 'textarea', 'select']);

/**
 * Events that are not one attribute named for the event, such as htmx's `hx-get` (which fires on click unless `hx-trigger` says
 * otherwise) and Stimulus's `data-action="click->menu#open"`.
 */
export const SPECIAL_EVENTS: readonly { readonly ecosystem: string; readonly matches: (shape: ElementShape, kind: EventKind) => boolean }[] = [
  {
    ecosystem: 'htmx',
    matches: (shape, kind) => {
      if (!HTMX_REQUESTS.some(name => has(shape, name))) return false;
      const trigger = valueOf(shape, 'hx-trigger');
      if (trigger === null) return kind === 'click' && !TYPES_INTO.has(shape.name.toLowerCase());
      return kind === 'click' ? /\bclick\b/.test(trigger) : /\bkey(?:down|up|press)\b/.test(trigger);
    },
  },
  {
    ecosystem: 'stimulus',
    matches: (shape, kind) => {
      const value = valueOf(shape, 'data-action');
      if (value === null) return false;
      return value.split(/\s+/).some(token => {
        const arrow = token.indexOf('->');
        // With no event named, a controller action runs on the element's default event, which is a click for anything that is not a field.
        if (arrow === -1) return kind === 'click' && token.includes('#') && !TYPES_INTO.has(shape.name.toLowerCase());
        const event = token.slice(0, arrow).split('.')[0] ?? '';
        return kind === 'click' ? event === 'click' : /^key(?:down|up|press)$/.test(event);
      });
    },
  },
  {
    ecosystem: 'hyperscript',
    matches: (shape, kind) => {
      const value = valueOf(shape, '_');
      return value !== null && new RegExp(`^\\s*on\\s+(?:${EVENT_NAMES[kind]})\\b`).test(value);
    },
  },
];

/** The words inside a template hole in a tag that give an event, such as Ember's `{{on "click" this.go}}`. */
export const HOLE_EVENTS: readonly { readonly ecosystem: string; readonly pattern: RegExp }[] = [
  { ecosystem: 'ember', pattern: /^\{\{\s*on\s+["'](\w+)["']/ },
];

/** The event a hole names, or `null`. */
export function holeEvent(hole: string): string | null {
  for (const row of HOLE_EVENTS) {
    const match = row.pattern.exec(hole);
    if (match !== null) return match[1] ?? null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Bound attributes
// ---------------------------------------------------------------------------------------------

/**
 * How each ecosystem writes an attribute whose value is worked out. `{name}` stands for the real attribute,
 * so `[attr.aria-label]`, `:aria-label` and `x-bind:aria-label` are all `aria-label`.
 */
export const BINDING_FORMS: readonly { readonly ecosystem: string; readonly form: string }[] = [
  { ecosystem: 'angular', form: '[attr.{name}]' },
  { ecosystem: 'angular', form: '[{name}]' },
  { ecosystem: 'angularjs', form: 'ng-attr-{name}' },
  { ecosystem: 'vue and blade', form: ':{name}' },
  { ecosystem: 'vue', form: 'v-bind:{name}' },
  { ecosystem: 'alpine', form: 'x-bind:{name}' },
  { ecosystem: 'lit', form: '?{name}' },
  { ecosystem: 'lit', form: '.{name}' },
  { ecosystem: 'datastar', form: 'data-attr-{name}' },
];

const BINDING_PATTERNS = BINDING_FORMS.map(row => {
  const [before = '', after = ''] = row.form.split('{name}');
  return new RegExp(`^${escapeText(before)}([^\\s]+?)${escapeText(after)}$`, 'i');
});

/** The attribute a name stands for, once any binding syntax around it is taken off. `[attr.aria-label]` gives `aria-label`. */
export function canonicalAttr(name: string): string {
  for (const pattern of BINDING_PATTERNS) {
    const match = pattern.exec(name);
    if (match !== null) return (match[1] ?? name).toLowerCase();
  }
  return name.toLowerCase();
}

/** Whether a name is written as a bound attribute, so its value is code and not text. */
export function isBound(name: string): boolean {
  return canonicalAttr(name) !== name.toLowerCase();
}

/** Attributes that say the same thing as another, by the name they are looked up under. An Angular `routerLink` gives a link an address. */
export const ATTR_ALIASES: Readonly<Record<string, readonly string[]>> = {
  href: ['routerlink', 'ng-href', 'xlink:href'],
};

// ---------------------------------------------------------------------------------------------
// Structure that is never a control
// ---------------------------------------------------------------------------------------------

/** Attributes that decide whether or how often something is drawn, or hold state. They are never a control. */
export const CONTROL_FLOW_ATTRS: readonly RegExp[] = [
  /^\*/, // Angular: *ngIf, *ngFor, *ngSwitchCase
  /^v-(?:if|else|else-if|for|show|once|pre|cloak|slot|memo)\b/, // Vue
  /^x-(?:if|for|show|cloak|data|init|ref|teleport|effect|id|transition)/, // Alpine
  /^:(?:if|for)$/, // HEEx
  /^(?:ng-if|ng-repeat|ng-show|ng-hide|ng-switch|ng-switch-when|ng-switch-default)$/, // AngularJS
  /^(?:hx-(?:target|swap|select|indicator|boost|push-url|include|params|vals|headers|confirm|disable|ext|sync|trigger))$/, // htmx settings
  /^data-(?:controller|[\w-]+-target|[\w-]+-value|[\w-]+-class|[\w-]+-outlet)$/, // Stimulus
  /^(?:wire:(?:key|id|ignore|loading|target|poll|init|model)|wire:model\..*)$/, // Livewire
  /^(?:slot|ref|key)$/,
];

/** Whether an attribute is about structure and state, and so cannot make an element a control. */
export function isControlFlowAttr(name: string): boolean {
  return CONTROL_FLOW_ATTRS.some(pattern => pattern.test(name.toLowerCase()));
}

/** Elements that group or place other things and draw nothing of their own. They are never a control. */
export const WRAPPER_TAGS: ReadonlySet<string> = new Set([
  'ng-container', 'ng-template', 'ng-content', 'router-outlet', 'template', 'slot', 'noscript',
  'svelte:fragment', 'svelte:head', 'svelte:window', 'svelte:body', 'svelte:document', 'svelte:options', 'svelte:self', 'svelte:element', 'svelte:component',
]);

export function isWrapperTag(name: string): boolean {
  return WRAPPER_TAGS.has(name.toLowerCase());
}

/** Whether an element has an event of a kind, in any of the spellings above. Structure attributes are left out. */
export function hasEvent(shape: ElementShape, kind: EventKind): boolean {
  const patterns = FORM_PATTERNS[kind];
  for (const attr of shape.attrs) {
    if (isControlFlowAttr(attr.name)) continue;
    if (patterns.some(pattern => pattern.test(attr.name))) return true;
  }
  return SPECIAL_EVENTS.some(row => row.matches(shape, kind));
}
