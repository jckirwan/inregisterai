/**
 * What runs inside the page. `collectPage` is handed to the browser as it is, so it uses nothing from outside
 * itself: no imports, no helpers from this file, nothing but the page's own DOM.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Repeated {
  /** A selector for the first item. */
  readonly selector: string;
  /** The items' shape: their tag and their children's tags. */
  readonly shape: string;
  readonly count: number;
  /** The box round all the items. */
  readonly box: Box;
  /** The first item's words, cut short. */
  readonly sample: string;
}

export interface Section {
  readonly selector: string;
  readonly tag: string;
  /** A landmark section (banner, navigation, main, region and the rest), or a large band with no landmark. */
  readonly kind: 'landmark' | 'band';
  /** The landmark role, explicit or from the tag. Absent for a band. */
  readonly role?: string;
  /** The landmark's name, from aria-label or aria-labelledby. */
  readonly name?: string;
  /** Set when the section is a part of `main`. */
  readonly inside?: 'main';
  /** Set when the section stays put as the page scrolls. */
  readonly position?: 'fixed' | 'sticky';
  readonly box: Box;
  readonly background: string;
  readonly headings: readonly { level: number; text: string }[];
  readonly text: string;
  readonly links: readonly { text: string; href: string }[];
  readonly linkCount: number;
  readonly controls: readonly { kind: string; label: string }[];
  readonly images: readonly { kind: 'img' | 'svg' | 'background'; alt: string; src: string; width: number; height: number }[];
  readonly repeated: readonly Repeated[];
}

/** One value of one style property, with where it was used. `in` counts uses by the kind of thing that used it. */
export interface StyleUse {
  readonly property: string;
  readonly value: string;
  readonly count: number;
  readonly in: Record<string, number>;
  /** For a property of words: how many characters were drawn in it, by the kind of thing, so running text weighs more than a label. */
  readonly chars?: Record<string, number>;
  readonly examples: readonly string[];
}

/** Something a person points at or tabs to, marked so its hover and focus looks can be read. */
export interface Target {
  readonly id: string;
  readonly kind: 'link' | 'button' | 'card';
  readonly selector: string;
  readonly focusable: boolean;
}

/** One button or button-like link as drawn, with what its markup says about it. Read so its kind can be worked out. */
export interface ButtonSeen {
  readonly selector: string;
  /** `button`, `a` or `input`. */
  readonly tag: string;
  /** The type of a button or input (`submit`, `button`, `reset`); empty for a link. */
  readonly type: string;
  readonly inForm: boolean;
  /** Class names, data attributes as `name=value`, the role and the id, lowercase, split by spaces. */
  readonly marks: string;
  /** Its words: the text, or the aria-label, or an input's value. */
  readonly words: string;
  readonly disabled: boolean;
  /** Computed styles. */
  readonly fill: string;
  readonly fillImage: boolean;
  readonly ink: string;
  readonly edgeWidth: number;
  readonly edgeStyle: string;
  readonly edgeColour: string;
  readonly weight: string;
  readonly size: string;
  /** Its case (text-transform) and letter spacing in em, so a kind's words are set from buttons of that kind. */
  readonly case?: string;
  readonly tracking?: string;
  readonly paddingX: number;
  readonly radius: string;
  readonly shadow: string;
  /** The fill of the nearest box behind it that has one, or the page's. */
  readonly behind: string;
  readonly box: Box;
  /** The most common colour inside it and round it, read from the screenshot. Set by the browser driver. */
  readonly pixels?: { readonly inside: string; readonly around: string };
  /** Drawn as words alone: no fill, no edge, no padding above or below, and no taller than its line. */
  readonly textOnly?: boolean;
}

/** A button or a field, with its drawn height, for the tap size. */
export interface ControlSeen {
  readonly selector: string;
  readonly kind: 'button' | 'field';
  /** A field's type (`text`, `email`, `select`, `checkbox` and the rest); `button` for a button. */
  readonly type: string;
  readonly height: number;
  /** A button drawn as words alone. It is a quiet button, and never sets the tap size. */
  readonly textOnly?: boolean;
}

export interface PageCapture {
  readonly title: string;
  readonly height: number;
  readonly sections: readonly Section[];
  readonly styles: readonly StyleUse[];
  readonly fontsLoaded: readonly string[];
  readonly targets: readonly Target[];
  readonly buttons: readonly ButtonSeen[];
  readonly controls: readonly ControlSeen[];
}

/** The properties read for a hover or focus look. */
export const STATE_PROPERTIES = [
  'color',
  'background-color',
  'border-top-color',
  'border-top-width',
  'box-shadow',
  'outline-color',
  'outline-style',
  'outline-width',
  'outline-offset',
  'text-decoration-line',
  'text-decoration-color',
  'opacity',
  'transform',
  'filter',
] as const;

/** Reads the page. Runs in the browser. */
export function collectPage(options: { targetsPerKind: number }): PageCapture {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'HEAD', 'BR', 'WBR']);
  const vw = window.innerWidth;
  const scrollY = window.scrollY;
  const clean = (text: string | null | undefined, max: number): string => {
    const t = (text ?? '').replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.slice(0, max - 3)}...` : t;
  };
  const boxOf = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  };
  const shown = (el: Element): boolean => {
    if (SKIP.has(el.tagName)) return false;
    const r = el.getBoundingClientRect();
    if (r.width * r.height < 4) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  };
  const kids = (el: Element): Element[] => [...el.children].filter(shown);
  const part = (el: Element): string => {
    const tag = el.tagName.toLowerCase();
    if (el.id !== '' && /^[A-Za-z][\w-]*$/.test(el.id)) return `${tag}#${el.id}`;
    const classes = [...el.classList].filter(c => /^[A-Za-z_][\w-]*$/.test(c)).slice(0, 2);
    let out = tag + classes.map(c => `.${c}`).join('');
    const parent = el.parentElement;
    if (parent !== null) {
      const same = [...parent.children].filter(c => c.tagName === el.tagName);
      if (same.length > 1 && classes.length === 0) out += `:nth-of-type(${same.indexOf(el) + 1})`;
    }
    return out;
  };
  const selectorOf = (el: Element): string => {
    const parts: string[] = [];
    let at: Element | null = el;
    while (at !== null && at !== document.body && at !== document.documentElement && parts.length < 4) {
      parts.unshift(part(at));
      if (at.id !== '') break;
      at = at.parentElement;
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  };

  // Landmarks.
  const IMPLICIT: Record<string, string> = { HEADER: 'banner', NAV: 'navigation', MAIN: 'main', FOOTER: 'contentinfo', ASIDE: 'complementary', SEARCH: 'search' };
  const LANDMARKS = new Set(['banner', 'navigation', 'main', 'contentinfo', 'complementary', 'region', 'form', 'search']);
  const nameOf = (el: Element): string | undefined => {
    const label = el.getAttribute('aria-label');
    if (label !== null && label.trim() !== '') return clean(label, 80);
    const by = el.getAttribute('aria-labelledby');
    if (by !== null) {
      const text = by
        .split(/\s+/)
        .map(id => document.getElementById(id)?.textContent ?? '')
        .join(' ');
      if (text.trim() !== '') return clean(text, 80);
    }
    return undefined;
  };
  const roleOf = (el: Element): string | undefined => {
    const explicit = el.getAttribute('role');
    if (explicit !== null && LANDMARKS.has(explicit)) return explicit;
    const implicit = IMPLICIT[el.tagName];
    if (implicit !== undefined) {
      // A header or footer inside an article or section is not a landmark.
      if ((el.tagName === 'HEADER' || el.tagName === 'FOOTER') && el.parentElement?.closest('article, aside, main, nav, section') != null) return undefined;
      return implicit;
    }
    if ((el.tagName === 'SECTION' || el.tagName === 'FORM') && nameOf(el) !== undefined) return el.tagName === 'SECTION' ? 'region' : 'form';
    return undefined;
  };

  // Bands: a box at least as wide as most of the page, stacked under each other.
  const isBand = (el: Element, within: Element): boolean => {
    const r = el.getBoundingClientRect();
    const w = within.getBoundingClientRect().width || vw;
    return r.width >= Math.min(w, vw) * 0.6 && r.height >= 24;
  };
  const stacked = (els: Element[]): boolean => {
    const boxes = els.map(e => e.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    for (let i = 1; i < boxes.length; i++) {
      const prev = boxes[i - 1] as DOMRect;
      const box = boxes[i] as DOMRect;
      if (box.top < prev.bottom - 2) return false;
    }
    return true;
  };

  interface Found {
    el: Element;
    role?: string;
    inside?: 'main';
  }
  const found: Found[] = [];
  /** A box that draws nothing of its own: no fill, edge, shadow or room above and below. Only these are looked through. */
  const plain = (el: Element): boolean => {
    if (!['DIV', 'SPAN'].includes(el.tagName) && !el.tagName.includes('-')) return false;
    const cs = getComputedStyle(el);
    const fill = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    const edge = parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0;
    return !fill && !edge && cs.boxShadow === 'none' && cs.backgroundImage === 'none' && parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) === 0;
  };
  /** Follows a chain of plain boxes that each wrap one box, to the first that holds several. */
  const unwrap = (el: Element): Element => {
    let at = el;
    for (let i = 0; i < 12; i++) {
      const inner = kids(at);
      if (inner.length !== 1 || roleOf(inner[0] as Element) !== undefined || !plain(inner[0] as Element)) return at;
      at = inner[0] as Element;
    }
    return at;
  };
  /** Says whether a box only holds the page's parts: it fills most of its container and holds landmarks, or bands stacked under each other. */
  const holdsParts = (el: Element, container: Element): boolean => {
    const own = el.getBoundingClientRect().height;
    const outer = container === document.body ? Math.max(document.documentElement.scrollHeight, own) : container.getBoundingClientRect().height;
    if (own < outer * 0.9) return false;
    const inner = kids(el);
    return inner.length === 1 || inner.some(k => roleOf(k) !== undefined) || (inner.length >= 2 && inner.every(k => isBand(k, el)) && stacked(inner));
  };
  const walk = (container: Element, inside: 'main' | undefined, depth: number): void => {
    for (const child of kids(container)) {
      const role = roleOf(child);
      if (role === 'main') {
        const holder = unwrap(child);
        const parts = kids(holder);
        if (parts.length >= 2 && parts.filter(k => isBand(k, holder)).length >= 2 && stacked(parts)) {
          for (const part of parts) {
            const own = roleOf(part);
            if (own !== undefined || isBand(part, holder)) found.push({ el: part, ...(own === undefined ? {} : { role: own }), inside: 'main' });
          }
        } else found.push({ el: child, role });
        continue;
      }
      if (role !== undefined) {
        found.push({ el: child, role, ...(inside === undefined ? {} : { inside }) });
        continue;
      }
      if (depth < 12 && holdsParts(child, container)) {
        walk(child, inside, depth + 1);
        continue;
      }
      if (isBand(child, container)) found.push({ el: child, ...(inside === undefined ? {} : { inside }) });
    }
  };
  walk(document.body, undefined, 0);

  // Cards: items of a repeated pattern that draw an edge, a fill, a shadow or round corners of their own.
  const cards = new WeakSet<Element>();
  const drawsABox = (el: Element): boolean => {
    const cs = getComputedStyle(el);
    const fill = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    const edge = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
    return fill || edge || cs.boxShadow !== 'none' || parseFloat(cs.borderTopLeftRadius) > 0;
  };
  const shapeOf = (el: Element): string => `${el.tagName.toLowerCase()}(${kids(el)
    .map(k => k.tagName.toLowerCase())
    .join(',')})`;
  const repeatedIn = (root: Element): Repeated[] => {
    const out: Repeated[] = [];
    const queue: Element[] = [root];
    while (queue.length > 0) {
      const el = queue.shift() as Element;
      const children = kids(el);
      const groups = new Map<string, Element[]>();
      for (const c of children) {
        const shape = shapeOf(c);
        groups.set(shape, [...(groups.get(shape) ?? []), c]);
      }
      const taken = new Set<Element>();
      for (const [shape, items] of groups) {
        const first = items[0] as Element;
        // An item is a thing with parts (a card, a list item, a link, a picture), not a run of paragraphs.
        const parts = first.querySelectorAll('*').length;
        const item = parts >= 1 || ['LI', 'A', 'BUTTON', 'IMG', 'FIGURE', 'ARTICLE', 'DT', 'DD', 'TR'].includes(first.tagName);
        if (item && (items.length >= 3 || (items.length === 2 && parts >= 2))) {
          const boxes = items.map(i => i.getBoundingClientRect());
          const left = Math.min(...boxes.map(b => b.left));
          const top = Math.min(...boxes.map(b => b.top));
          out.push({
            selector: selectorOf(first),
            shape,
            count: items.length,
            box: {
              x: Math.round(left),
              y: Math.round(top + scrollY),
              width: Math.round(Math.max(...boxes.map(b => b.right)) - left),
              height: Math.round(Math.max(...boxes.map(b => b.bottom)) - top),
            },
            sample: clean((first as HTMLElement).innerText, 100),
          });
          for (const item of items) {
            taken.add(item);
            if (drawsABox(item)) cards.add(item);
          }
        }
      }
      // Patterns inside an item are part of the item, so they are not looked for.
      for (const c of children) if (!taken.has(c)) queue.push(c);
    }
    return out;
  };

  const levelOf = (el: Element): number => {
    const m = /^H([1-6])$/.exec(el.tagName);
    if (m !== null) return Number(m[1]);
    return Number(el.getAttribute('aria-level') ?? '2') || 2;
  };
  const labelOf = (el: Element): string => {
    const aria = el.getAttribute('aria-label');
    if (aria !== null && aria.trim() !== '') return clean(aria, 80);
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      const label = el.labels?.[0]?.textContent;
      if (label != null && label.trim() !== '') return clean(label, 80);
      if ('placeholder' in el && el.placeholder !== '') return clean(el.placeholder, 80);
      if (el instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(el.type)) return clean(el.value, 80);
      return '';
    }
    return clean((el as HTMLElement).innerText, 80);
  };
  const controlKind = (el: Element): string => {
    if (el instanceof HTMLInputElement) return el.type === 'submit' || el.type === 'button' || el.type === 'reset' ? 'button' : `input:${el.type}`;
    if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') return 'button';
    return el.tagName.toLowerCase();
  };

  /** A band that a landmark fills, such as a custom element that draws a nav, takes the landmark's role. */
  const filledBy = (el: Element): Element | undefined => {
    const box = el.getBoundingClientRect();
    return [...el.querySelectorAll('header, nav, footer, aside, search, form, section, [role]')].find(inner => {
      if (roleOf(inner) === undefined || roleOf(inner) === 'main') return false;
      const r = inner.getBoundingClientRect();
      return r.width * r.height >= box.width * box.height * 0.8;
    });
  };
  const sections: Section[] = found.map(({ el, role: own, inside }) => {
    const filler = own === undefined ? filledBy(el) : undefined;
    const role = own ?? (filler === undefined ? undefined : roleOf(filler));
    const named = filler ?? el;
    const position = getComputedStyle(el).position;
    const headings = [...el.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].filter(shown).map(h => ({ level: levelOf(h), text: clean(h.textContent, 120) }));
    const links = [...el.querySelectorAll('a[href]')].filter(shown);
    const controls = [...el.querySelectorAll('button, [role="button"], input:not([type="hidden"]), select, textarea')].filter(shown);
    const images = [
      ...[...el.querySelectorAll('img')].filter(shown).map(img => {
        const r = img.getBoundingClientRect();
        return { kind: 'img' as const, alt: img.getAttribute('alt') ?? '', src: img.currentSrc || img.src, width: Math.round(r.width), height: Math.round(r.height) };
      }),
      ...[...el.querySelectorAll('svg[role="img"], svg[aria-label]')].filter(shown).map(svg => {
        const r = svg.getBoundingClientRect();
        return { kind: 'svg' as const, alt: svg.getAttribute('aria-label') ?? '', src: '', width: Math.round(r.width), height: Math.round(r.height) };
      }),
      ...[el, ...el.querySelectorAll('*')]
        .filter(e => shown(e) && /url\(/.test(getComputedStyle(e).backgroundImage))
        .map(e => {
          const r = e.getBoundingClientRect();
          const src = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(e).backgroundImage)?.[1] ?? '';
          return { kind: 'background' as const, alt: '', src, width: Math.round(r.width), height: Math.round(r.height) };
        }),
    ].slice(0, 20);
    const name = role === undefined ? undefined : nameOf(named);
    return {
      selector: selectorOf(el),
      tag: el.tagName.toLowerCase(),
      kind: role === undefined ? 'band' : 'landmark',
      ...(role === undefined ? {} : { role }),
      ...(name === undefined ? {} : { name }),
      ...(inside === undefined ? {} : { inside }),
      ...(position === 'fixed' || position === 'sticky' ? { position } : {}),
      box: boxOf(el),
      background: getComputedStyle(el).backgroundColor,
      headings,
      text: clean((el as HTMLElement).innerText, 240),
      links: links.slice(0, 30).map(a => ({ text: labelOf(a), href: a.getAttribute('href') ?? '' })),
      linkCount: links.length,
      controls: controls.slice(0, 30).map(c => ({ kind: controlKind(c), label: labelOf(c) })),
      images,
      repeated: repeatedIn(el),
    };
  });
  sections.sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  // Cards outside any section count too.
  if (found.length === 0) repeatedIn(document.body);

  // Styles. Every value of every property read, with how often and where.
  const uses = new Map<string, { property: string; value: string; count: number; in: Record<string, number>; chars?: Record<string, number>; examples: string[] }>();
  const add = (property: string, value: string, context: string, el: Element, chars?: number): void => {
    const key = `${property}\u0000${value}`;
    let use = uses.get(key);
    if (use === undefined) {
      use = { property, value, count: 0, in: {}, examples: [] };
      uses.set(key, use);
    }
    use.count++;
    use.in[context] = (use.in[context] ?? 0) + 1;
    if (chars !== undefined) {
      use.chars = use.chars ?? {};
      use.chars[context] = (use.chars[context] ?? 0) + chars;
    }
    if (use.examples.length < 3) {
      const sel = selectorOf(el);
      if (!use.examples.includes(sel)) use.examples.push(sel);
    }
  };
  /** A box this tall or less may be a button whatever its line; a taller one only when it holds two lines or fewer. */
  const TALLEST_BUTTON = 64;
  /** What a card or a panel holds and a button does not. */
  const BLOCK_CONTENT = 'p, h1, h2, h3, h4, h5, h6, ul, ol, dl, img, picture, video, figure, table, section, article';
  /**
   * True when a box draws a button's shape: a fill or an edge, padding to its sides, and a box or rounded corners. It
   * holds words and icons only, and is no taller than a button, so a card drawn as a link is not one.
   */
  const drawsAShape = (el: Element): boolean => {
    if (el.querySelector(BLOCK_CONTENT) !== null) return false;
    const cs = getComputedStyle(el);
    const line = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.25 : parseFloat(cs.lineHeight);
    const frame = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    if (el.getBoundingClientRect().height > Math.max(line * 2 + frame + 2, TALLEST_BUTTON)) return false;
    const fill = !/^(transparent|rgba\(.*,\s*0\))$/.test(cs.backgroundColor);
    const edge = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && cs.borderTopStyle !== 'hidden' && !/^(transparent|rgba\(.*,\s*0\))$/.test(cs.borderTopColor);
    const boxed = cs.display.includes('block') || cs.display.includes('flex') || cs.display.includes('grid') || parseFloat(cs.borderTopLeftRadius) > 0;
    return (fill || edge) && parseFloat(cs.paddingLeft) >= 8 && boxed;
  };
  /**
   * The box that draws a link: the link itself, or its one child when the link draws nothing and holds nothing else,
   * as when a router's link wraps a styled pill.
   */
  const faceOf = (el: Element): Element => {
    if (el.tagName !== 'A' || drawsAShape(el)) return el;
    const kids = [...el.children];
    const ownText = [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
    return kids.length === 1 && !ownText && drawsAShape(kids[0] as Element) ? (kids[0] as Element) : el;
  };
  /** A link drawn as a button: a fill or an edge, padding and a box or rounded corners, on the link or its one child. */
  const isButton = (el: Element): boolean => {
    if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') return true;
    if (el instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(el.type)) return true;
    if (el.tagName === 'A') return drawsAShape(faceOf(el));
    return false;
  };
  /**
   * A button drawn as words alone: no fill, no edge, no padding above or below, and no taller than its line. It is a
   * quiet button, but it does not say how tall a control is, so it never sets the tap size.
   */
  const isTextOnly = (el: Element): boolean => {
    const cs = getComputedStyle(el);
    const see = (c: string): boolean => !/^(transparent|rgba\(.*,\s*0\))$/.test(c);
    if (see(cs.backgroundColor) || cs.backgroundImage !== 'none') return false;
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && see(cs.borderTopColor)) return false;
    if (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none' && see(cs.borderBottomColor)) return false;
    if (parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) > 1) return false;
    const line = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.25 : parseFloat(cs.lineHeight);
    return el.getBoundingClientRect().height <= line + 1;
  };
  const contextOf = (el: Element): string => {
    if (el === document.body || el === document.documentElement) return 'page';
    if (/^H[1-6]$/.test(el.tagName)) return el.tagName.toLowerCase();
    if (isButton(el)) return 'button';
    if (el.closest('button, [role="button"]') !== null) return 'button';
    if (el.tagName === 'A') return 'link';
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return 'field';
    if (cards.has(el)) return 'card';
    if (el.tagName === 'IMG' || el.tagName === 'SVG' || el.tagName === 'VIDEO' || el.tagName === 'PICTURE') return 'image';
    const heading = el.closest('h1, h2, h3, h4, h5, h6');
    if (heading !== null) return heading.tagName.toLowerCase();
    const link = el.closest('a[href]');
    if (link !== null) return isButton(link) ? 'button' : 'link';
    if (el.closest('nav') !== null) return 'nav';
    return 'text';
  };
  /** How many characters of its own the element draws: its text nodes, not its children's. */
  const ownText = (el: Element): number => {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return Math.max(1, (el.value || el.placeholder).length);
    if (el instanceof HTMLSelectElement) return Math.max(1, el.value.length);
    let n = 0;
    for (const node of el.childNodes) if (node.nodeType === Node.TEXT_NODE) n += (node.textContent ?? '').replace(/\s+/g, ' ').trim().length;
    return n;
  };
  const transparent = (c: string): boolean => c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c) || / \/ 0\)$/.test(c);
  const px = (v: string): number => parseFloat(v);

  const all = [document.documentElement, document.body, ...document.body.querySelectorAll('*')].filter(e => e === document.documentElement || e === document.body || shown(e));
  for (const el of all) {
    const cs = getComputedStyle(el);
    const context = contextOf(el);
    if (!transparent(cs.backgroundColor)) add('background', cs.backgroundColor, context, el);
    const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
    const borderColours = new Set<string>();
    for (const side of sides) {
      const width = cs.getPropertyValue(`border-${side.toLowerCase()}-width`);
      const style = cs.getPropertyValue(`border-${side.toLowerCase()}-style`);
      if (px(width) > 0 && style !== 'none' && style !== 'hidden') {
        const colour = cs.getPropertyValue(`border-${side.toLowerCase()}-color`);
        if (!transparent(colour)) borderColours.add(colour);
        add(side === 'Top' ? 'border-top-width' : 'border-width', width, context, el);
      }
    }
    for (const colour of borderColours) add('border', colour, context, el);
    const chars = ownText(el);
    if (chars > 0) {
      add('text', cs.color, context, el, chars);
      add('font-family', cs.fontFamily, context, el, chars);
      add('font-size', cs.fontSize, context, el, chars);
      add('font-weight', cs.fontWeight, context, el, chars);
      add('font-style', cs.fontStyle, context, el, chars);
      add('line-height', cs.lineHeight === 'normal' ? 'normal' : `${Math.round((px(cs.lineHeight) / px(cs.fontSize)) * 100) / 100}`, context, el, chars);
      add('letter-spacing', cs.letterSpacing === 'normal' ? '0em' : `${Math.round((px(cs.letterSpacing) / px(cs.fontSize)) * 1000) / 1000}em`, context, el, chars);
      add('text-transform', cs.textTransform, context, el, chars);
    }
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
    if (corners.some(c => px(c) > 0)) add('radius', corners.every(c => c === corners[0]) ? (corners[0] as string) : corners.join(' '), context, el);
    if (cs.boxShadow !== 'none') add('shadow', cs.boxShadow, context, el);
    // A box centred with auto margins reports them as lengths that only fill the room left over, so they are not space.
    const parent = el.parentElement;
    const room = parent === null ? 0 : parent.clientWidth - px(getComputedStyle(parent).paddingLeft) - px(getComputedStyle(parent).paddingRight);
    const centred = px(cs.marginLeft) > 0 && Math.abs(px(cs.marginLeft) - px(cs.marginRight)) < 1 && Math.abs(room - el.getBoundingClientRect().width - px(cs.marginLeft) - px(cs.marginRight)) < 1.5;
    for (const side of sides) {
      const pad = cs.getPropertyValue(`padding-${side.toLowerCase()}`);
      if (px(pad) > 0) add('padding', pad, context, el);
      const margin = cs.getPropertyValue(`margin-${side.toLowerCase()}`);
      if (px(margin) > 0 && !(centred && (side === 'Left' || side === 'Right'))) add('margin', margin, context, el);
    }
    if (cs.display.includes('flex') || cs.display.includes('grid')) {
      if (cs.rowGap !== 'normal' && px(cs.rowGap) > 0) add('gap', cs.rowGap, context, el);
      if (cs.columnGap !== 'normal' && px(cs.columnGap) > 0 && cs.columnGap !== cs.rowGap) add('gap', cs.columnGap, context, el);
    }
    if (cs.maxWidth !== 'none') add('max-width', cs.maxWidth, context, el);
    if ((el.tagName === 'BUTTON' || isButton(el) || el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && !(isButton(el) && isTextOnly(el))) add('control-height', `${Math.round(el.getBoundingClientRect().height)}px`, context, el);
  }

  // Fonts the site loads itself.
  const fontsLoaded = new Set<string>();
  document.fonts.forEach(face => {
    if (face.status === 'loaded') fontsLoaded.add(face.family.replace(/^["']|["']$/g, ''));
  });
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList | undefined;
    try {
      rules = sheet.cssRules;
    } catch {
      rules = undefined;
    }
    for (const rule of rules === undefined ? [] : [...rules]) {
      if (rule instanceof CSSFontFaceRule) fontsLoaded.add(rule.style.getPropertyValue('font-family').replace(/^["']|["']$/g, '').trim());
    }
  }

  // Targets for hover and focus: the first of each look, up to a few of each kind.
  const targets: Target[] = [];
  const seen = new Set<string>();
  const pick = (kind: Target['kind'], els: Element[]): void => {
    let n = 0;
    for (const el of els) {
      if (n >= options.targetsPerKind) break;
      const cs = getComputedStyle(el);
      const look = `${kind}|${el.tagName}|${el.className}|${cs.color}|${cs.backgroundColor}`;
      if (seen.has(look)) continue;
      seen.add(look);
      const id = `t${targets.length}`;
      el.setAttribute('data-capture-target', id);
      const focusable = (el as HTMLElement).tabIndex >= 0;
      targets.push({ id, kind, selector: selectorOf(el), focusable });
      n++;
    }
  };
  const visible = (el: Element): boolean => shown(el);
  const clickable = [...document.querySelectorAll('a[href], button, [role="button"], input[type="submit"], input[type="button"]')].filter(visible);
  pick('button', clickable.filter(isButton));
  pick('link', clickable.filter(el => el.tagName === 'A' && !isButton(el)));
  pick('card', [...document.querySelectorAll('*')].filter(el => cards.has(el) && visible(el)));

  // Buttons, and links drawn or named as buttons, one record each, for their kind.
  const namedAButton = (el: Element): boolean => [...el.classList].some(c => /(^|[-_])(btn|button)([-_]|$)/i.test(c));
  const behindOf = (el: Element): string => {
    for (let at = el.parentElement; at !== null; at = at.parentElement) {
      const fill = getComputedStyle(at).backgroundColor;
      if (!transparent(fill)) return fill;
    }
    return 'rgb(255, 255, 255)';
  };
  const marksOf = (el: Element): string => {
    const out: string[] = [];
    const read = (at: Element): void => {
      out.push(...at.classList);
      for (const attr of [...at.attributes]) if (attr.name.startsWith('data-') && attr.name !== 'data-capture-target') out.push(`${attr.name}=${attr.value}`);
      const role = at.getAttribute('role');
      if (role !== null) out.push(`role=${role}`);
      if (at.id !== '') out.push(`id=${at.id}`);
    };
    read(el);
    const face = faceOf(el);
    if (face !== el) read(face);
    // A custom element that wraps only this control, such as a design system's button element, often says the kind in
    // its own attributes (variant="primary"). Its tag name and every attribute but its looks are read too.
    for (let inner: Element = el, at = el.parentElement; at !== null && at.tagName.includes('-') && at.children.length === 1; inner = at, at = at.parentElement) {
      if (at.firstElementChild !== inner) break;
      out.push(at.tagName.toLowerCase(), ...at.classList);
      for (const attr of [...at.attributes]) if (!['class', 'style', 'id', 'data-capture-target'].includes(attr.name)) out.push(`${attr.name}=${attr.value}`);
    }
    return out.join(' ').toLowerCase();
  };
  const buttonEls = clickable.filter(el => isButton(el) || (el.tagName === 'A' && namedAButton(el)));
  const buttons: ButtonSeen[] = buttonEls.map(el => {
    const face = faceOf(el);
    const cs = getComputedStyle(face);
    const words = el instanceof HTMLInputElement ? el.value : clean((el as HTMLElement).innerText, 80) || clean(el.getAttribute('aria-label'), 80) || clean(el.getAttribute('title'), 80);
    return {
      selector: selectorOf(el),
      tag: el.tagName.toLowerCase(),
      type: el instanceof HTMLButtonElement || el instanceof HTMLInputElement ? el.type : '',
      inForm: el.closest('form') !== null,
      marks: marksOf(el),
      words,
      disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true',
      fill: cs.backgroundColor,
      fillImage: cs.backgroundImage !== 'none',
      ink: cs.color,
      edgeWidth: px(cs.borderTopWidth),
      edgeStyle: cs.borderTopStyle,
      edgeColour: cs.borderTopColor,
      weight: cs.fontWeight,
      size: cs.fontSize,
      case: cs.textTransform,
      tracking: cs.letterSpacing === 'normal' ? '0em' : `${Math.round((px(cs.letterSpacing) / px(cs.fontSize)) * 1000) / 1000}em`,
      paddingX: px(cs.paddingLeft),
      radius: cs.borderTopLeftRadius,
      shadow: cs.boxShadow,
      behind: behindOf(face),
      box: boxOf(face),
      textOnly: isTextOnly(face),
    };
  });
  const fieldEls = [...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea')].filter(visible);
  const controls: ControlSeen[] = [
    ...buttonEls.map(el => {
      const face = faceOf(el);
      return { selector: selectorOf(el), kind: 'button' as const, type: 'button', height: Math.round(face.getBoundingClientRect().height), textOnly: isTextOnly(face) };
    }),
    ...fieldEls.map(el => ({
      selector: selectorOf(el),
      kind: 'field' as const,
      type: el instanceof HTMLInputElement ? el.type : el.tagName.toLowerCase(),
      height: Math.round(el.getBoundingClientRect().height),
    })),
  ];

  return {
    title: document.title,
    height: Math.round(document.documentElement.scrollHeight),
    sections,
    styles: [...uses.values()],
    fontsLoaded: [...fontsLoaded].filter(f => f !== ''),
    targets,
    buttons,
    controls,
  };
}

/** Reads the state properties of one marked target. Runs in the browser. */
export function readTarget(args: { id: string; properties: readonly string[] }): Record<string, string> | undefined {
  const el = document.querySelector(`[data-capture-target="${args.id}"]`);
  if (el === null) return undefined;
  const cs = getComputedStyle(el);
  const out: Record<string, string> = {};
  for (const p of args.properties) out[p] = cs.getPropertyValue(p);
  return out;
}
