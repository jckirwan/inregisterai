import { IrBlock, reflect } from './base.ts';

/** `plain` is the old name for `bullets`. It stays until the check refuses old step names (0024). */
const KINDS = ['bullets', 'numbered', 'bare', 'plain'] as const;

/**
 * `ir-list`: a list of items: bulleted, numbered or bare. Prop: `kind`. Slot: `items` (its children).
 *
 * It draws a real `<ul>` or `<ol>` and puts each block it was given in its own `<li>`,
 * so a screen reader says how many items there are.
 */
export class IrList extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['kind'] as const;

  declare kind: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const kind = this.choice('kind', KINDS, 'bullets');
    const numbered = kind === 'numbered';
    const bare = kind === 'bare';
    const list = this.wrap(numbered ? 'ol' : 'ul');
    // A list with no markers loses its list meaning in Safari, so the role says it again.
    if (bare) list.setAttribute('role', 'list');
    else list.removeAttribute('role');
    const marks = bare ? 'list-none' : `ps-ir-5 marker:text-ir-muted ${numbered ? 'list-decimal' : 'list-disc'}`;
    list.className = `flex flex-col gap-ir-1 font-ir-body text-ir-size-body leading-[1.6] text-ir-ink ${marks}`;
    for (const child of [...list.children]) {
      if (child.localName === 'li') continue;
      const item = document.createElement('li');
      child.replaceWith(item);
      item.append(child);
    }
  }
}

reflect(IrList);
