import { arcPath, onCircle } from './arc.ts';
import { inline } from './inline.ts';
import { listOf, numberIn } from './plot-data.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** How far round an arc goes, in turns. Each is a half circle or more, the same distance either side of the top. */
export const SWEEPS = { half: 0.5, wide: 220 / 360, 'three-quarters': 0.75 } as const;

/** The radius of the outer ring in a box of 100, and how far inside it each next ring lies. */
const RADIUS = 42;
const NEXT = 12;
/** At most this many rings, one inside the next, and this many sections in all. */
const RINGS = 4;
const SECTIONS = 24;
/** The space left between two sections that meet, in turns, so they are told apart without their colours. */
const GAP = 0.006;

/** One part of a ring: how much of the whole it is, its data colour, which ring it is on and what it is called. */
export interface Section {
  readonly value: number;
  readonly fill: string;
  readonly ring: number;
  readonly name: string;
}

/** The sections written for a ring. One with no size is left out, and one with no colour takes the data colours in turn. */
export function sectionsOf(value: unknown): readonly Section[] {
  return listOf(value)
    .slice(0, SECTIONS)
    .flatMap((row, at) => {
      const size = numberIn(row, 'value');
      if (size === undefined || size <= 0) return [];
      const fill = typeof row['fill'] === 'string' && /^data-[1-8]$/.test(row['fill']) ? row['fill'] : `data-${(at % 8) + 1}`;
      const ring = Math.min(Math.max(Math.trunc(numberIn(row, 'ring') ?? 0), 0), RINGS - 1);
      return [{ value: size, fill, ring, name: typeof row['name'] === 'string' ? row['name'] : '' }];
    });
}

/** What a screen reader hears for a ring of sections when no words say it: each name and its figure. */
export const sectionWords = (sections: readonly Section[]): string => sections.map(one => `${one.name} ${one.value}`.trim()).join(', ');

export interface RingShare {
  /** How far round the value goes, from 0 to 1, or `undefined` while that is not known. */
  readonly share: number | undefined;
  /** The colour of the value, a brand setting read as `var(...)`. */
  readonly colour: string;
  /** The words shown in the middle. They are also the value a screen reader says, so they are hidden from it here. */
  readonly words: string;
  /** Parts of the ring, each in its own colour. With them, a value is a mark across the ring. */
  readonly sections: readonly Section[];
  /** What a section's `value` is a part of. */
  readonly whole: number;
  readonly sweep: keyof typeof SWEEPS;
  /** The class of the thickness step, or nothing for the brand's --meter-height. */
  readonly thickness: string;
  /** Whether the ends of the value are square. */
  readonly square: boolean;
  readonly track: 'line' | 'pale' | 'none';
  /** Whether the whole drawing turns while the work goes on. */
  readonly turning: boolean;
  /** The class of the size step and of the weight step of the words, or nothing for small words. */
  readonly size: string;
  readonly weight: string;
  /** The colour of the words, from a `numbertone` step, or nothing for the brand's text colour. */
  readonly wordColour: string;
  /** Where the words sit in an arc: at its foot or in its middle. */
  readonly place: 'foot' | 'middle';
}

/** One path of the ring. The line's thickness is a step's or the brand's --meter-height, whatever size the ring is. */
function stroke(path: SVGPathElement, d: string, colour: string, cap: 'round' | 'butt', width = 'var(--ir-thickness, var(--meter-height))'): void {
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke-linecap', cap);
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  path.style.setProperty('stroke', colour);
  path.style.setProperty('stroke-width', width);
}

/**
 * Draws a ring or an arc beside the browser's own `<progress>` or `<meter>`, which stays in the block for a screen reader and is
 * not seen. Both are kept from draw to draw.
 */
export function drawRing(block: HTMLElement, control: HTMLElement, look: 'ring' | 'arc', fill: string, told: RingShare): void {
  let svg = block.querySelector<SVGSVGElement>(':scope > svg');
  let middle = block.querySelector<HTMLElement>(':scope > span');
  // Anything beyond the three, such as what a server's page was given, is taken out.
  if (svg === null || middle === null || control.parentNode !== block || block.children.length !== 3) {
    svg = document.createElementNS(SVG, 'svg');
    middle = document.createElement('span');
    block.replaceChildren(control, svg, middle);
  }
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  middle.setAttribute('aria-hidden', 'true');
  // A ring is drawn whole, from the top. An arc is drawn the same distance either side of the top, in a box cut under its ends.
  const sweep = look === 'ring' ? 1 : SWEEPS[told.sweep];
  const from = look === 'ring' ? 0 : 1 - sweep / 2;
  const tall = look === 'ring' ? 100 : Math.ceil(onCircle(50, 50, RADIUS, sweep / 2)[1]) + 6;
  const turns = told.share === undefined && told.sections.length === 0 ? true : told.turning && (told.share ?? 0) < 1;
  svg.setAttribute('viewBox', `0 0 100 ${tall}`);
  svg.setAttribute('class', `${fill} ${told.thickness} ir:block ir:w-full${turns ? ' ir:motion-safe:ir-turning' : ''}`);
  svg.style.setProperty('overflow', 'visible');

  const cap = told.square ? 'butt' : 'round';
  const track = told.track === 'none' ? 'transparent' : told.track === 'pale' ? `color-mix(in oklab, ${told.colour} 18%, transparent)` : 'var(--color-line)';
  const paths: [string, string, 'round' | 'butt', string?][] = [];
  const arc = (ring: number, start: number, end: number): string => arcPath(50, 50, RADIUS - NEXT * ring, from + sweep * start, from + sweep * end);
  const rings = told.sections.length === 0 ? [0] : [...new Set(told.sections.map(one => one.ring))].sort((a, b) => a - b);
  for (const ring of rings) {
    paths.push([arc(ring, 0, 1), track, cap]);
    let at = 0;
    for (const part of told.sections.filter(one => one.ring === ring)) {
      const end = Math.min(at + part.value / told.whole, 1);
      paths.push([arc(ring, at, Math.max(end - GAP, at)), `var(--${part.fill})`, 'butt']);
      at = end;
    }
  }
  // While it is not known how far it has got, a quarter of the way goes round.
  if (told.sections.length === 0) paths.push([arc(0, 0, told.share ?? 0.25), told.colour, cap]);
  else if (told.share !== undefined) {
    const turn = from + sweep * told.share;
    paths.push([`M${onCircle(50, 50, RADIUS - 8, turn).join(' ')}L${onCircle(50, 50, RADIUS + 8, turn).join(' ')}`, 'var(--color-text)', 'butt', '3px']);
  }
  while (svg.children.length < paths.length) svg.append(document.createElementNS(SVG, 'path'));
  while (svg.children.length > paths.length) svg.lastElementChild?.remove();
  paths.forEach(([d, colour, end, width], index) => {
    const path = svg.children[index] as SVGPathElement;
    stroke(path, d, colour, end, width);
    // The track under the arcs, which the gate tells apart: the arcs carry the value.
    path.toggleAttribute('data-ir-track', colour === track);
  });

  const size = told.size === '' ? 'ir:text-ir-size-small' : told.size;
  const place = look === 'arc' && told.place === 'foot' ? 'ir:items-end' : 'ir:items-center';
  middle.className = `ir:absolute ir:inset-0 ir:flex ir:justify-center ir:text-center ir:font-ir-body ${size} ${told.weight} ${told.wordColour === '' ? 'ir:text-ir-ink' : ''} ${place}`;
  // The words stay inside the innermost ring: they wrap in the room it leaves, and a word longer than that is broken.
  const room = told.words === '' ? '' : `${Math.min(18 + NEXT * (rings.length - 1), 36)}%`;
  // It has no other style, so anything else a server's page was given goes. Read as words, since a server's style cannot be listed.
  const own = [...(told.wordColour === '' ? [] : ['color']), ...(room === '' ? [] : ['padding-inline-start', 'padding-inline-end', 'overflow-wrap', 'line-height'])];
  if ((middle.getAttribute('style') ?? '').split(';').some(one => one.trim() !== '' && !own.includes(one.split(':')[0]!.trim()))) middle.removeAttribute('style');
  inline(middle, { color: told.wordColour, 'padding-inline': room, 'overflow-wrap': room === '' ? '' : 'anywhere', 'line-height': room === '' ? '' : '1.15' });
  if (middle.childElementCount > 0 || middle.textContent !== told.words) middle.textContent = told.words;
}

/** Takes the ring away, when a block goes back to being a bar. */
export function dropRing(block: HTMLElement): void {
  block.querySelector(':scope > svg')?.remove();
  block.querySelector(':scope > span[aria-hidden]')?.remove();
}

/** The classes and the width of a block drawn as a ring or an arc. Its width is a step of the media scale, the thumbnail's unless said. */
export function ringBlock(block: HTMLElement, width: string): string {
  if (width === '') block.style.setProperty('inline-size', 'var(--media-thumb)');
  else block.style.removeProperty('inline-size');
  return `ir:inline-block ir:relative ir:max-w-full ${width === '' ? '' : `ir-width-${width}`}`;
}
