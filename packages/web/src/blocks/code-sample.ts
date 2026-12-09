import { IrBlock, reflect } from './base.ts';

/**
 * `ir-code-sample`: shows a piece of code exactly as written. Text slot: `code`.
 *
 * It draws `<pre><code>` and sets the code with textContent, so it is never read as markup.
 * A line that is too wide scrolls inside the block and never widens the page.
 * Code reads left to right in every language, so the block says so itself.
 */
export class IrCodeSample extends IrBlock {
  static readonly observedAttributes = ['code'] as const;

  declare code: string;

  protected override update(): void {
    this.paint('block min-w-0 max-w-full');
    const frame = this.inner('pre');
    frame.dir = 'ltr';
    // A box that scrolls must be reachable from the keyboard.
    frame.tabIndex = 0;
    frame.className = 'ir-focus ir-frame-rule max-w-full overflow-x-auto rounded-ir-card bg-ir-highlight p-ir-4 text-start font-ir-code text-ir-size-small leading-relaxed text-ir-ink [scrollbar-color:var(--color-muted)_transparent] [scrollbar-width:thin]';
    let code = frame.firstElementChild;
    if (code === null || code.localName !== 'code' || frame.childElementCount !== 1) {
      code = document.createElement('code');
      frame.replaceChildren(code);
    }
    code.className = 'font-ir-code';
    code.textContent = this.getAttribute('code') ?? '';
  }
}

reflect(IrCodeSample);
