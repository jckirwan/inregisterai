/**
 * Whether what a page puts inside an atom draws the same there. The atoms' reset reaches everything inside an atom (record 0076)
 * and its rules are important, so it takes the margin, padding, border and a few looks off the page's own elements too. It leans one way: whatever is not known to lose nothing keeps the component it stands in.
 */
import { readTag } from './codemods.ts';
import type { Element } from './tree.ts';

/** Elements the reset changes in more ways than margin, padding and border, so a class on one may lose something. */
const MORE_THAN_BOXES = /^(?:h[1-6]|a|b|strong|small|sub|sup|code|kbd|samp|pre|ul|ol|menu|img|svg|video|canvas|audio|iframe|embed|object|button|input|select|optgroup|textarea|progress|summary|table|hr|abbr|fieldset|legend|dialog)$/;
/** Elements a browser gives no look the reset would take. */
const NO_LOOK = new Set(['div', 'span', 'section', 'article', 'header', 'footer', 'main', 'nav', 'aside', 'em', 'i', 'br', 'time', 'label']);
/** Tailwind classes that set nothing the reset sets on a plain box. Room, edges and any name of the site's own are not here. */
const SAFE_CLASS = new RegExp(
  `^(?:[a-z][a-z0-9-]*:)*(?:${[
    'flex|inline-flex|grid|inline-grid|block|inline-block|inline|hidden|contents|relative|absolute|sticky|isolate|truncate|uppercase|lowercase|capitalize|normal-case|italic|not-italic|underline|line-through|no-underline|tabular-nums|antialiased|grow|shrink|sr-only',
    'flex-(?:row|col|row-reverse|col-reverse|wrap|nowrap|1|auto|none|initial)',
    '(?:grow|shrink)-0',
    'grid-cols-(?:\\d+|none)|(?:col|row)-span-(?:\\d+|full)',
    'gap(?:-[xy])?-[\\d.]+|gap(?:-[xy])?-px',
    '(?:items|justify|self|content|place-items|place-content|justify-items)-(?:start|end|center|between|around|evenly|baseline|stretch|normal|auto)',
    '(?:w|h|size|min-w|min-h|max-w|max-h)-(?:[\\d./]+|px|full|auto|screen|fit|min|max|none|xs|sm|md|lg|[2-7]xl|prose)',
    'text-(?:left|center|right|start|end|xs|sm|base|lg|[2-9]?xl|balance|pretty|wrap|nowrap)',
    '(?:text|bg)-(?:(?:muted|card|primary|secondary|accent|popover|destructive)(?:-foreground)?|foreground|background|black|white|transparent|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d+)(?:/\\d+)?',
    'font-(?:thin|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono)',
    '(?:leading|tracking)-(?:[\\d.]+|none|tighter|tight|snug|normal|relaxed|loose|wide|wider|widest)',
    'rounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full))?|shadow(?:-(?:none|sm|md|lg|xl|2xl))?|opacity-\\d+',
    'whitespace-(?:normal|nowrap|pre|pre-line|pre-wrap)|break-(?:words|all|normal)|overflow(?:-[xy])?-(?:hidden|auto|visible|scroll)|line-clamp-\\d+',
  ].join('|')})$`,
);

/** Where the elements from a place on begin. They are in the order they open, so a walk of one range searches for its start and stops at its end. */
export function firstFrom(elements: readonly Element[], from: number): number {
  let first = 0;
  for (let high = elements.length; first < high; ) {
    const middle = (first + high) >> 1;
    if ((elements[middle] as Element).at < from) first = middle + 1;
    else high = middle;
  }
  return first;
}

/**
 * What the page wrote between two places that would lose some of its look inside an atom, as it is named to a person. Undefined when nothing would.
 * Only shadcn/ui stands on Tailwind's reset. Every other library's look comes from a theme and props, so nothing is known of a bare element or a class.
 */
export function losesItsLook(text: string, elements: readonly Element[], from: number, to: number, library: string, replaced: (at: number) => boolean): string | undefined {
  const inside = text.slice(from, to);
  // Children handed in from another file, and what a function draws, cannot be seen from here.
  for (const m of inside.matchAll(/\{\s*(?:[\w$]+\.)*(?:children|render\w*\([^{}]*\))\s*\}/g)) if (!replaced(from + m.index)) return 'content handed in from elsewhere';
  for (let i = firstFrom(elements, from); i < elements.length && (elements[i] as Element).at < to; i++) {
    const { name, at, silent } = elements[i] as Element;
    if (replaced(at) || name.startsWith('ir-') || silent) continue;
    const named = `<${name}>`;
    if (!/^[a-z]/.test(name)) return named;
    const tag = readTag(text, at);
    if (tag === undefined || tag.attrs.some(a => a.name === 'style')) return named;
    const classes = tag.attrs.find(a => a.name === 'className' || a.name === 'class');
    if (classes === undefined) {
      // shadcn/ui stands on Tailwind, whose own reset has already done to a bare element what the atoms' does.
      if (library === 'shadcn' || NO_LOOK.has(name)) continue;
      return named;
    }
    const list = /^(["'])([^"']*)\1$/.exec(classes.value ?? '')?.[2]?.split(/\s+/).filter(Boolean);
    if (library !== 'shadcn' || MORE_THAN_BOXES.test(name) || list === undefined || !list.every(one => SAFE_CLASS.test(one))) return named;
  }
  return undefined;
}
