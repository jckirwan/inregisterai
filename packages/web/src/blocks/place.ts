import { BREAKPOINT_NAMES, parseScreenSteps } from '@inregister/definition/responsive';

/**
 * Where things sit, written per screen (0102), such as `"center lg:start"`. The first value is drawn by the block's own class, as
 * one value is. Each screen size after it gets one class that reads one variable of the block, so there is one rule for every
 * value at a size. The values are the block's fixed list, so nothing typed in reaches the style.
 */

/** What a place may set: each CSS property it moves, and what each value of the block's list means for it. */
export type Place<T extends string> = Partial<Record<'justify' | 'items' | 'text' | 'flow', Readonly<Record<T, string>>>>;

/** Every class written out whole, so Tailwind's scan finds each one. */
const CLASSES = {
  justify: { sm: 'ir:sm:[justify-content:var(--ir-justify-sm)]', md: 'ir:md:[justify-content:var(--ir-justify-md)]', lg: 'ir:lg:[justify-content:var(--ir-justify-lg)]', xl: 'ir:xl:[justify-content:var(--ir-justify-xl)]', '2xl': 'ir:2xl:[justify-content:var(--ir-justify-2xl)]' },
  items: { sm: 'ir:sm:[align-items:var(--ir-items-sm)]', md: 'ir:md:[align-items:var(--ir-items-md)]', lg: 'ir:lg:[align-items:var(--ir-items-lg)]', xl: 'ir:xl:[align-items:var(--ir-items-xl)]', '2xl': 'ir:2xl:[align-items:var(--ir-items-2xl)]' },
  text: { sm: 'ir:sm:[text-align:var(--ir-text-sm)]', md: 'ir:md:[text-align:var(--ir-text-md)]', lg: 'ir:lg:[text-align:var(--ir-text-lg)]', xl: 'ir:xl:[text-align:var(--ir-text-xl)]', '2xl': 'ir:2xl:[text-align:var(--ir-text-2xl)]' },
  flow: { sm: 'ir:sm:[flex-direction:var(--ir-flow-sm)]', md: 'ir:md:[flex-direction:var(--ir-flow-md)]', lg: 'ir:lg:[flex-direction:var(--ir-flow-lg)]', xl: 'ir:xl:[flex-direction:var(--ir-flow-xl)]', '2xl': 'ir:2xl:[flex-direction:var(--ir-flow-2xl)]' },
} as const;

/**
 * Reads the attribute `name` of `host`. `first` is the value for the smallest screen, or `undefined` when it names none of
 * `allowed`. `classes` draws the later screen sizes, and `stepped` says there are some. Variables of an earlier value are taken away.
 */
export function placeByScreen<T extends string>(host: HTMLElement, name: string, allowed: readonly T[], place: Place<T>): { first: T | undefined; classes: string; stepped: boolean } {
  const written = host.getAttribute(name) ?? '';
  // Left out, as on nearly every block of a long list, and no variables of an earlier value to take away: nothing to work out.
  if (written === '' && !host.hasAttribute('style')) return { first: undefined, classes: '', stepped: false };
  const read = /\s/.test(written.trim()) ? parseScreenSteps(written, allowed) : undefined;
  const value = read !== undefined && 'value' in read ? read.value : undefined;
  const properties = Object.keys(place) as (keyof typeof CLASSES)[];
  if (host.hasAttribute('style')) for (const property of properties) for (const size of BREAKPOINT_NAMES) host.style.removeProperty(`--ir-${property}-${size}`);
  const classes: string[] = [];
  for (const { size, step } of value?.steps ?? []) {
    for (const property of properties) {
      host.style.setProperty(`--ir-${property}-${size}`, place[property]?.[step as T] ?? '');
      classes.push(CLASSES[property][size]);
    }
  }
  const first = value === undefined ? written : value.base;
  return { first: allowed.find(one => one === first), classes: classes.join(' '), stepped: classes.length > 0 };
}
