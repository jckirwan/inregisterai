import { inline } from './inline.ts';

/** How a bar is finished: diagonal stripes, stripes that move, a still gloss, or a shine that sweeps along it. */
export const FINISHES = ['flat', 'stripes', 'flowing', 'gloss', 'shine'] as const;

/** The class of each finish, written whole so the stylesheet's build finds it. */
const FINISH_CLASSES: Readonly<Record<(typeof FINISHES)[number], string>> = {
  flat: '',
  stripes: 'ir:ir-finish-stripes',
  flowing: 'ir:ir-finish-stripes',
  gloss: 'ir:ir-finish-gloss',
  shine: 'ir:ir-finish-shine',
};

/** The brand setting a corner step reads. A step a site added reads its own `--radius-` setting. */
const CORNERS: Readonly<Record<string, string>> = { round: '--radius-avatar' };

/** The colour of a `tone` step: a data colour has its own setting, every other tone is one of the brand's colours. */
export const toneColour = (tone: string): string => (tone.startsWith('data-') ? `var(--${tone})` : `var(--color-${tone})`);

export interface BarLook {
  /** A `tone` step, or nothing. */
  readonly tone: string;
  /** A radius step for both ends, or nothing for round ends. */
  readonly round: string;
  readonly pale: boolean;
  /** No track at all under the value. */
  readonly bare?: boolean;
}

/** Puts the tone, the corner and the pale track on the bar, each as a property of its own, so a bar without them is as it was. */
export function dressBar(bar: HTMLElement, look: BarLook): void {
  inline(bar, {
    '--ir-bar': look.tone === '' ? '' : toneColour(look.tone),
    '--ir-bar-end': look.round === '' ? '' : `var(${CORNERS[look.round] ?? `--radius-${look.round}`})`,
    '--ir-area-track': look.bare === true ? 'transparent' : '',
    'background-color': look.pale ? 'color-mix(in oklab, var(--ir-bar, var(--color-action)) 18%, transparent)' : '',
  });
}

export interface Drawn extends BarLook {
  /** How full it is, from 0 to 1, or `undefined` while that is not known. */
  readonly share: number | undefined;
  readonly finish: (typeof FINISHES)[number];
  readonly upright: boolean;
  /** Classes of the fill, thickness and height steps. */
  readonly classes: string;
  /** Whether the reading is in the worst part of its range, which a meter draws in the danger colour. */
  readonly danger: boolean;
}

/**
 * A bar the block draws itself, for a finish or a bar that stands upright, which the browser's own inner parts cannot take.
 * The browser's element stays in the block, unseen, and is what a screen reader hears.
 */
export function drawBar(block: HTMLElement, control: HTMLElement, told: Drawn): void {
  let bar = block.querySelector<HTMLElement>(':scope > [data-ir-bar]');
  // Anything beyond the control, the bar and the two parts in it, such as what a server's page was given, is taken out.
  const whole = (part: Element | null | undefined): boolean => part?.childElementCount === 1;
  if (bar === null || control.parentNode !== block || block.childElementCount !== 2 || !whole(bar) || !whole(bar.firstElementChild) || (bar.firstElementChild?.firstElementChild?.childNodes.length ?? 0) > 0) {
    bar = document.createElement('span');
    const full = document.createElement('span');
    full.append(document.createElement('span'));
    bar.append(full);
    block.replaceChildren(control, bar);
  }
  // With no value, stripes fill the whole track and move. Any other finish is a part in the middle, as the browser's own bar.
  const striped = told.finish === 'stripes' || told.finish === 'flowing';
  const share = told.share ?? (striped ? 1 : 0.4);
  const done = told.share !== undefined && told.share >= 1;
  bar.setAttribute('data-ir-bar', '');
  bar.setAttribute('aria-hidden', 'true');
  bar.className = `ir:ir-drawn-bar ${told.upright ? 'ir:ir-drawn-upright' : ''} ${told.classes}`;
  dressBar(bar, told);
  const full = bar.firstElementChild as HTMLElement;
  full.className = 'ir:ir-drawn-full';
  inline(full, {
    'inline-size': told.upright ? '' : `${Math.round(share * 10000) / 100}%`,
    'block-size': told.upright ? `${Math.round(share * 10000) / 100}%` : '',
    'inset-inline-start': told.upright || told.share !== undefined || striped ? '' : '30%',
    color: told.danger ? 'var(--color-danger)' : '',
  });
  const finish = full.firstElementChild as HTMLElement;
  // A finished bar is at rest: nothing on it moves.
  const moves = !done && (told.finish === 'flowing' || told.finish === 'shine');
  finish.className = done && told.finish === 'shine' ? '' : `${FINISH_CLASSES[told.finish]}${moves && striped ? ' ir:motion-safe:ir-flowing' : ''}`;
}

/** Takes the drawn bar away, when a block goes back to the browser's own. */
export function dropBar(block: HTMLElement): void {
  block.querySelector(':scope > [data-ir-bar]')?.remove();
}
