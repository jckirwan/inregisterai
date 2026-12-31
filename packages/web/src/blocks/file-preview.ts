import { IrBlock, reflect } from './base.ts';
import { rootOf } from './root.ts';

/**
 * `ir-file-preview`: a small picture of a chosen file, before it is sent (0186). Props: `from`, `at`, `of`.
 *
 * It reads the file from the field on the page and draws it from an address only this document can use, given back once the
 * picture is read. So no file and no address is kept in state (0158), and nothing from content can point it anywhere. The
 * file's name is its alt text. A file that is not a picture draws nothing.
 */
export class IrFilePreview extends IrBlock {
  static readonly observedAttributes = ['from', 'at', 'of'] as const;

  declare from: string;
  declare at: string;
  declare of: string;

  /** The field is found by its id, which is only on the page. */
  protected override readonly drawsOnConnect = true;

  #shown: File | undefined;

  protected override update(): void {
    this.paint('ir:block ir:shrink-0');
    // Asked of the element, not of a class of the browser's: a server's document has none.
    const input = rootOf(this).getElementById(this.getAttribute('from') ?? '') as HTMLInputElement | null;
    const file = input?.type === 'file' ? input.files?.[this.count('at') ?? -1] : undefined;
    if (file === this.#shown) return;
    this.#shown = file;
    if (file === undefined || !file.type.startsWith('image/')) {
      this.replaceChildren();
      return;
    }
    const picture = document.createElement('img');
    const address = URL.createObjectURL(file);
    const done = (): void => URL.revokeObjectURL(address);
    picture.addEventListener('load', done);
    picture.addEventListener('error', done);
    picture.className = 'ir:block ir:size-ir-avatar ir:rounded-ir-control ir:object-cover';
    picture.alt = file.name;
    picture.src = address;
    this.replaceChildren(picture);
  }
}

reflect(IrFilePreview);
