import { inline } from './inline.ts';

/** A length the brand sets, such as `0.5rem`, in pixels. */
function pixels(element: Element, setting: string): number {
  const value = getComputedStyle(element).getPropertyValue(setting).trim();
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) return 0;
  return value.endsWith('rem') ? amount * (Number.parseFloat(getComputedStyle(element.ownerDocument.documentElement).fontSize) || 16) : amount;
}

const clamp = (value: number, least: number, most: number): number => Math.max(least, Math.min(value, most));

export interface Stay {
  /** Places it again, as after the window was drawn again. */
  place(): void;
  /** Stops following, and leaves the window where it would stand by itself. */
  end(): void;
}

/**
 * An overlay with `place: beside` stands beside what opened it: on its reading end, else its reading start, else under or
 * over it, the brand's `--panel-offset` away and never nearer the screen's edge than its `--panel-margin`. With no room on
 * any side, as on a phone, it stands where it would anyway. It follows as the page scrolls or the screen changes size, and
 * stays where it was when what opened it is gone, as an event that a save draws somewhere else.
 */
export function standBeside(dialog: HTMLElement, opener: Element): Stay {
  const doc = dialog.ownerDocument;
  const view = doc.defaultView!;
  const clear = (): void => inline(dialog, { left: '', top: '', right: '', bottom: '', margin: '' });
  const place = (): void => {
    if (!opener.isConnected) return;
    const at = opener.getBoundingClientRect();
    if (at.width === 0 && at.height === 0) return;
    const width = dialog.offsetWidth;
    const height = dialog.offsetHeight;
    const room = { width: doc.documentElement.clientWidth, height: view.innerHeight };
    const gap = pixels(dialog, '--panel-offset');
    const edge = pixels(dialog, '--panel-margin');
    const across = clamp(at.top, edge, room.height - height - edge);
    const along = (): number => clamp(getComputedStyle(dialog).direction === 'rtl' ? at.right - width : at.left, edge, room.width - width - edge);
    const right = at.right + gap + width <= room.width - edge ? { left: at.right + gap, top: across } : undefined;
    const left = at.left - gap - width >= edge ? { left: at.left - gap - width, top: across } : undefined;
    const rtl = getComputedStyle(dialog).direction === 'rtl';
    const where =
      (rtl ? (left ?? right) : (right ?? left)) ??
      (at.bottom + gap + height <= room.height - edge ? { left: along(), top: at.bottom + gap } : at.top - gap - height >= edge ? { left: along(), top: at.top - gap - height } : undefined);
    if (where === undefined) return clear();
    inline(dialog, { margin: '0px', right: 'auto', bottom: 'auto', left: `${Math.round(where.left)}px`, top: `${Math.round(where.top)}px` });
  };
  view.addEventListener('scroll', place, { capture: true, passive: true });
  view.addEventListener('resize', place, { passive: true });
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
  sizes?.observe(dialog);
  place();
  return {
    place,
    end() {
      view.removeEventListener('scroll', place, { capture: true });
      view.removeEventListener('resize', place);
      sizes?.disconnect();
      clear();
    },
  };
}
