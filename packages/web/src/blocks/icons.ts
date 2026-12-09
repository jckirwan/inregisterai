/**
 * The small set of symbols the blocks can draw. Each is one path on a 24 by 24 grid, drawn as a line
 * in the colour of the text around it. The line's width and the symbol's size are settings.
 */
export const ICONS = {
  add: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM16 16l4.5 4.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  next: 'M9 5l7 7l-7 7',
  back: 'M15 5l-7 7l7 7',
  up: 'M5 15l7-7l7 7',
  down: 'M5 9l7 7l7-7',  person: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  info: 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  warning: 'M12 4l9.5 16h-19zM12 10v4.5M12 17v.5',
  star: 'M12 3.5l2.6 5.4l5.9.8l-4.3 4.1l1 5.9L12 16.9l-5.2 2.8l1-5.9l-4.3-4.1l5.9-.8z',
  heart: 'M12 20s-7.5-4.6-7.5-10a4.2 4.2 0 0 1 7.5-2.6A4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
} as const;

export type IconName = keyof typeof ICONS;

export const ICON_NAMES = Object.keys(ICONS) as readonly IconName[];

/** Symbols that point along the reading direction, so they turn round in a language that reads the other way. */
const DIRECTIONAL: readonly IconName[] = ['next', 'back'];

const SVG = 'http://www.w3.org/2000/svg';

/** Draws one symbol. It is hidden from screen readers. A block that gives it meaning adds the spoken label itself. */
export function drawIcon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', `inline-block size-ir-icon shrink-0 fill-none stroke-current stroke-(length:--icon-line) ${DIRECTIONAL.includes(name) ? 'rtl:-scale-x-100' : ''}`);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}
