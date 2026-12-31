import { arcPath } from './arc.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** A ring is drawn in a square of 100, an arc in the top half of one. The margin round it takes half the line. */
const SHAPES = {
  ring: { box: '0 0 100 100', centre: 50, from: 0, sweep: 1 },
  arc: { box: '0 0 100 56', centre: 50, from: 0.75, sweep: 0.5 },
} as const;

export interface RingShare {
  /** How far round the value goes, from 0 to 1, or `undefined` while that is not known. */
  readonly share: number | undefined;
  /** The colour of the value, a brand setting read as `var(...)`. */
  readonly colour: string;
  /** The words shown in the middle. They are also the value a screen reader says, so they are hidden from it here. */
  readonly words: string;
}

/** One path of the ring: the track or the value. The line's thickness is the brand's --meter-height, whatever size the ring is. */
function stroke(path: SVGPathElement, d: string, colour: string): void {
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  path.style.setProperty('stroke', colour);
  path.style.setProperty('stroke-width', 'var(--meter-height)');
}

/**
 * Draws a ring or an arc beside the browser's own `<progress>` or `<meter>`, which stays in the block for a screen reader and is
 * not seen. Both are kept from draw to draw.
 */
export function drawRing(block: HTMLElement, control: HTMLElement, look: 'ring' | 'arc', fill: string, told: RingShare): void {
  const shape = SHAPES[look];
  let svg = block.querySelector<SVGSVGElement>(':scope > svg');
  let middle = block.querySelector<HTMLElement>(':scope > span');
  if (svg === null || middle === null || control.parentNode !== block) {
    svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.append(document.createElementNS(SVG, 'path'), document.createElementNS(SVG, 'path'));
    middle = document.createElement('span');
    middle.setAttribute('aria-hidden', 'true');
    block.replaceChildren(control, svg, middle);
  }
  const busy = told.share === undefined ? ' ir:motion-safe:ir-turning' : '';
  svg.setAttribute('viewBox', shape.box);
  svg.setAttribute('class', `${fill} ir:block ir:w-full${busy}`);
  svg.style.setProperty('overflow', 'visible');
  const [track, value] = svg.children as unknown as [SVGPathElement, SVGPathElement];
  const arc = (share: number): string => arcPath(shape.centre, shape.centre, 42, shape.from, shape.from + shape.sweep * share);
  stroke(track, arc(1), 'var(--color-line)');
  // While it is not known how far it has got, a quarter of the way goes round.
  stroke(value, arc(told.share ?? 0.25), told.colour);
  middle.className = `ir:absolute ir:inset-0 ir:flex ir:justify-center ir:text-center ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink ${look === 'arc' ? 'ir:items-end' : 'ir:items-center'}`;
  middle.textContent = told.words;
}

/** Takes the ring away, when a block goes back to being a bar. */
export function dropRing(block: HTMLElement): void {
  block.querySelector(':scope > svg')?.remove();
  block.querySelector(':scope > span')?.remove();
}

/** The classes and the width of a block drawn as a ring or an arc. Its width is a step of the media scale, the thumbnail's unless said. */
export function ringBlock(block: HTMLElement, width: string): string {
  if (width === '') block.style.setProperty('inline-size', 'var(--media-thumb)');
  else block.style.removeProperty('inline-size');
  return `ir:inline-block ir:relative ir:max-w-full ${width === '' ? '' : `ir-width-${width}`}`;
}
