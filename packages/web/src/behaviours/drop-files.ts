import { partAt, type Behaviour } from './behaviour.ts';

/** Whether a file is one the field takes, as its `accept` says: `.pdf`, `image/*` or `image/png`. */
function fits(file: File, accept: string): boolean {
  const kinds = accept.split(',').map(one => one.trim().toLowerCase()).filter(one => one !== '');
  if (kinds.length === 0) return true;
  const type = file.type.toLowerCase();
  return kinds.some(kind => (kind.startsWith('.') ? file.name.toLowerCase().endsWith(kind) : kind.endsWith('/*') ? type.startsWith(kind.slice(0, -1)) : type === kind));
}

/**
 * `drop-files`: files let go over the atom, or pasted while focus is in it, are given to the file field `field` points at, which
 * tells the page as if they had been chosen there. So there is one place a file is kept, one name it is sent under and one check.
 * The field takes as many as it would by itself, and only the kinds it accepts: the rest raise `refused` with how many.
 *
 * `over` is raised as a file is carried over the atom and as it leaves, so the page can show where to let go. A file let go beside
 * the atom is not opened by the browser in place of the page while the atom is there.
 */
export const behaviour: Behaviour = {
  name: 'drop-files',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    let field: unknown;
    let over = false;
    const input = (): HTMLInputElement | undefined => {
      const part = partAt(element, field);
      const control = part === null ? undefined : context.controlOf(part);
      return control instanceof HTMLInputElement && control.type === 'file' && !control.disabled && control.getAttribute('aria-disabled') !== 'true' ? control : undefined;
    };
    const say = (now: boolean): void => {
      if (now === over) return;
      over = now;
      context.raise('over', { over });
    };
    const take = (files: readonly File[]): void => {
      const to = input();
      if (to === undefined || files.length === 0) return;
      const good = files.filter(file => fits(file, to.accept));
      const kept = to.multiple ? good : good.slice(0, 1);
      if (kept.length > 0) {
        const list = new DataTransfer();
        for (const file of kept) list.items.add(file);
        to.files = list.files;
        to.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (kept.length < files.length) context.raise('refused', { count: files.length - kept.length });
    };
    const carries = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') === true;
    const onOver = (event: DragEvent): void => {
      if (!carries(event)) return;
      event.preventDefault();
      const inside = event.composedPath().includes(element);
      if (event.dataTransfer !== null) event.dataTransfer.dropEffect = inside && input() !== undefined ? 'copy' : 'none';
      say(inside && input() !== undefined);
    };
    const onDrop = (event: DragEvent): void => {
      if (!carries(event)) return;
      event.preventDefault();
      const inside = event.composedPath().includes(element);
      say(false);
      if (inside) take([...(event.dataTransfer?.files ?? [])]);
    };
    /** Out of the window, or given up with Escape. */
    const onLeave = (event: DragEvent): void => {
      if (event.relatedTarget === null) say(false);
    };
    const onPaste = (event: ClipboardEvent): void => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length === 0) return;
      event.preventDefault();
      take(files);
    };
    doc.addEventListener('dragover', onOver);
    doc.addEventListener('drop', onDrop);
    doc.addEventListener('dragleave', onLeave);
    element.addEventListener('paste', onPaste);
    return {
      update(reads) {
        field = reads['field'];
      },
      detach() {
        doc.removeEventListener('dragover', onOver);
        doc.removeEventListener('drop', onDrop);
        doc.removeEventListener('dragleave', onLeave);
        element.removeEventListener('paste', onPaste);
      },
    };
  },
};
