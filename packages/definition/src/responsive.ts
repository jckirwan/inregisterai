/**
 * Screen sizes and layout widths, taken from Tailwind's defaults so a team that knows Tailwind knows these.
 *
 * Breakpoints are screen widths, like Tailwind's `sm:` to `2xl:`. Container sizes are the widths of a box, like Tailwind's
 * `@sm:` container queries and `max-w-md`. Every target uses these numbers. The web reads the same values from Tailwind itself.
 */
export const BREAKPOINTS = { sm: 40, md: 48, lg: 64, xl: 80, '2xl': 96 } as const;
export type Breakpoint = keyof typeof BREAKPOINTS;
export const BREAKPOINT_NAMES = Object.keys(BREAKPOINTS) as readonly Breakpoint[];

/** Tailwind's default container sizes, in rem. */
export const CONTAINERS = { '3xs': 16, '2xs': 18, xs: 20, sm: 24, md: 28, lg: 32, xl: 36, '2xl': 42, '3xl': 48, '4xl': 56, '5xl': 64, '6xl': 72, '7xl': 80 } as const;
export type ContainerSize = keyof typeof CONTAINERS;

/** What a responsive value follows: the width of the screen, or the width of a container (the nearest one, or one by name). */
export type ResponsiveOn = { readonly kind: 'screen' } | { readonly kind: 'container'; readonly name: string | undefined };

/** One change in a responsive value: from this size up, the value is `value`. */
export interface ResponsiveStep {
  /** The size as written, such as `md` or `@3xl`. */
  readonly size: string;
  /** The width it starts at, in rem. */
  readonly rem: number;
  readonly value: number;
}

/** A whole number that changes with the width of the screen or of a container. */
export interface Responsive {
  readonly base: number;
  readonly on: ResponsiveOn;
  /** Smallest first. */
  readonly steps: readonly ResponsiveStep[];
}

/** A container's name: lower-case words joined by "-", as Tailwind's `@container/name` takes them. */
export function isContainerName(name: string): boolean {
  return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name);
}

/**
 * Reads a responsive whole number written the Tailwind way.
 *
 * - `"1 md:2 xl:3"` follows the screen: Tailwind's breakpoints `sm` to `2xl`.
 * - `"1 @md:2 @3xl:3"` follows the nearest container: Tailwind's container sizes `@3xs` to `@7xl`.
 * - `"1 @3xl/page:2 @6xl/page:3"` follows the container named `page`.
 *
 * The first part, with no size, is the value at the smallest width and is required. The sizes go smallest first.
 * One value follows one thing: the screen, or one container. Every number is from `min` to `max`.
 * Gives the problem in plain words when the text does not fit.
 */
export function parseResponsive(text: string, min: number, max: number, widths: Readonly<Record<Breakpoint, number>> = BREAKPOINTS): { value: Responsive } | { problem: string } {
  const parts = text.trim().split(/\s+/).filter(part => part !== '');
  if (parts.length === 0) return { problem: 'it is empty' };
  const number = (raw: string): number | undefined => {
    if (!/^\d+$/.test(raw)) return undefined;
    const value = Number(raw);
    return value >= min && value <= max ? value : undefined;
  };
  const [first = '', ...rest] = parts;
  const base = number(first);
  if (base === undefined) return { problem: `it must start with a whole number from ${min} to ${max}, for the smallest width` };

  let on: ResponsiveOn | undefined;
  const steps: ResponsiveStep[] = [];
  for (const part of rest) {
    const screen = /^([a-z0-9]+):(\S+)$/.exec(part);
    const container = /^@([a-z0-9]+)(?:\/([^:]+))?:(\S+)$/.exec(part);
    let here: ResponsiveOn;
    let size: string;
    let rem: number;
    let raw: string;
    if (screen !== null && Object.hasOwn(BREAKPOINTS, screen[1] ?? '')) {
      here = { kind: 'screen' };
      size = screen[1] ?? '';
      rem = widths[size as Breakpoint];
      raw = screen[2] ?? '';
    } else if (container !== null && Object.hasOwn(CONTAINERS, container[1] ?? '')) {
      const name = container[2];
      if (name !== undefined && !isContainerName(name)) return { problem: `"${name}" in "${part}" is not a container name. A name is lower-case words joined by "-"` };
      here = { kind: 'container', name };
      size = `@${container[1] ?? ''}`;
      rem = CONTAINERS[(container[1] ?? '') as ContainerSize];
      raw = container[3] ?? '';
    } else {
      return { problem: `"${part}" is not a size and a number. Use a screen size (${BREAKPOINT_NAMES.map(known => `${known}:`).join(', ')}) or a container size (@3xs: to @7xl:, or @md/name: for a named container)` };
    }
    const value = number(raw);
    if (value === undefined) return { problem: `"${part}" needs a whole number from ${min} to ${max}` };
    if (on !== undefined && (on.kind !== here.kind || (on.kind === 'container' && here.kind === 'container' && on.name !== here.name))) {
      return { problem: `"${part}" follows something else than the parts before it. One value follows the screen, or one container` };
    }
    on = here;
    const last = steps[steps.length - 1];
    if (last !== undefined && rem <= last.rem) return { problem: `"${part}" is out of order or given twice. Write the sizes smallest first` };
    steps.push({ size, rem, value });
  }
  return { value: { base, on: on ?? { kind: 'screen' }, steps } };
}

/** The value at a given width in rem: the base, then each step the width has reached. */
export function valueAt(responsive: Responsive, rem: number): number {
  let value = responsive.base;
  for (const step of responsive.steps) if (rem >= step.rem) value = step.value;
  return value;
}

/** One change in a value written per screen: from this screen size up, the step is `step`. */
export interface ScreenStep {
  /** A screen size, `sm` to `2xl`. */
  readonly size: Breakpoint;
  readonly step: string;
}

/** A step of a scale that may change at Tailwind's screen sizes, such as `"5 lg:6"` (0040). */
export interface ScreenSteps {
  readonly base: string;
  /** Smallest first. */
  readonly steps: readonly ScreenStep[];
}

/**
 * Reads a step of a scale written per screen, the Tailwind way: a step for the smallest screen, then `size:step` at each
 * screen size where it changes, smallest first, such as `"5 lg:6"`. `allowed` is every step the scale has.
 * A plain step with no sizes, such as `"4"` or `4`, reads too. Gives the problem in plain words when it does not fit.
 */
export function parseScreenSteps(value: unknown, allowed: readonly (string | number | boolean)[]): { value: ScreenSteps } | { problem: string } {
  if (typeof value !== 'string' && typeof value !== 'number') return { problem: 'it must be a step, or a step and then a step at each screen size where it changes' };
  const known = allowed.map(String);
  const parts = String(value).trim().split(/\s+/).filter(part => part !== '');
  const [first = '', ...rest] = parts;
  if (!known.includes(first)) return { problem: `it must start with one of ${known.join(', ')}, for the smallest screen` };
  const steps: ScreenStep[] = [];
  for (const part of rest) {
    const match = /^([a-z0-9]+):(\S+)$/.exec(part);
    const size = match?.[1] ?? '';
    if (match === null || !Object.hasOwn(BREAKPOINTS, size)) return { problem: `"${part}" is not a screen size and a step. Use ${BREAKPOINT_NAMES.map(name => `${name}:`).join(', ')}` };
    const step = match[2] ?? '';
    if (!known.includes(step)) return { problem: `"${part}" names "${step}", which is not one of ${known.join(', ')}` };
    const last = steps[steps.length - 1];
    if (last !== undefined && BREAKPOINTS[size as Breakpoint] <= BREAKPOINTS[last.size]) return { problem: `"${part}" is out of order or given twice. Write the sizes smallest first` };
    steps.push({ size: size as Breakpoint, step });
  }
  return { value: { base: first, steps } };
}
