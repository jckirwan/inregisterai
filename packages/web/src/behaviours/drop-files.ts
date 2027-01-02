import { listed, partAt, type Behaviour } from './behaviour.ts';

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
 * `over` is raised as a file is carried over the atom and as it leaves, so the page can show where to let go. Its `fits` says
 * whether every file carried is of a kind the field takes, as far as the browser tells a kind before the drop. With `words`,
 * text let go over the atom or pasted on it, outside a field, raises `words` with it. With `kinds`, an item that is neither, such
 * as a card of the page's own, raises `item` with the first of those kinds it holds and what it holds of it. A file let go beside
 * the atom is not opened by the browser in place of the page while the atom is there.
 */
export const behaviour: Behaviour = {
  name: 'drop-files',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    let field: unknown;
    let over = false;
    let fitting = true;
    let words = false;
    let kinds: readonly string[] = [];
    const input = (): HTMLInputElement | undefined => {
      const part = partAt(element, field);
      const control = part === null ? undefined : context.controlOf(part);
      return control instanceof HTMLInputElement && control.type === 'file' && !control.disabled && control.getAttribute('aria-disabled') !== 'true' ? control : undefined;
    };
    const say = (now: boolean, takes = true): void => {
      if (now === over && (!now || takes === fitting)) return;
      over = now;
      fitting = takes;
      context.raise('over', { over, fits: now && takes });
    };
    /** Whether the field would take everything carried, going by the kinds alone: names are not told until the drop. */
    const carried = (event: DragEvent): boolean => {
      const to = input();
      const kinds = (to?.accept ?? '').split(',').map(one => one.trim().toLowerCase()).filter(one => one !== '');
      // A kind written as a file ending cannot be judged yet.
      if (to === undefined || kinds.length === 0 || kinds.some(kind => kind.startsWith('.'))) return to !== undefined;
      const items = [...(event.dataTransfer?.items ?? [])].filter(item => item.kind === 'file');
      return (to.multiple || items.length <= 1) && items.every(item => fits(new File([], '', { type: item.type }), to.accept));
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
    const carriesWords = (event: DragEvent): boolean => words && event.dataTransfer?.types.includes('text/plain') === true;
    /** The first of the kinds asked for that is carried. A browser writes kinds in small letters. */
    const kindOf = (data: DataTransfer | null): string | undefined => kinds.find(kind => data?.types.includes(kind) === true);
    /** A field takes its own words. */
    const typing = (target: EventTarget | null): boolean => target instanceof Element && target.closest('input, textarea, [contenteditable]') !== null;
    const onOver = (event: DragEvent): void => {
      if (!carries(event)) {
        const inside = event.composedPath().includes(element) && !typing(event.target) && kindOf(event.dataTransfer) !== undefined;
        if (inside) event.preventDefault();
        if (kinds.length > 0) say(inside);
        if (inside) return;
        if (carriesWords(event) && event.composedPath().includes(element) && !typing(event.target)) event.preventDefault();
        return;
      }
      event.preventDefault();
      const inside = event.composedPath().includes(element);
      if (event.dataTransfer !== null) event.dataTransfer.dropEffect = inside && input() !== undefined ? 'copy' : 'none';
      say(inside && input() !== undefined, carried(event));
    };
    const onDrop = (event: DragEvent): void => {
      if (!carries(event)) {
        say(false);
        const kind = typing(event.target) ? undefined : kindOf(event.dataTransfer);
        if (kind !== undefined && event.composedPath().includes(element)) {
          event.preventDefault();
          context.raise('item', { kind, value: event.dataTransfer?.getData(kind) ?? '' });
          return;
        }
        const dropped = event.dataTransfer?.getData('text/plain') ?? '';
        if (!carriesWords(event) || dropped === '' || !event.composedPath().includes(element) || typing(event.target)) return;
        event.preventDefault();
        context.raise('words', { value: dropped });
        return;
      }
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
      if (files.length === 0) {
        const kind = typing(event.target) ? undefined : kindOf(event.clipboardData);
        if (kind !== undefined) {
          event.preventDefault();
          context.raise('item', { kind, value: event.clipboardData?.getData(kind) ?? '' });
          return;
        }
        const pasted = event.clipboardData?.getData('text/plain') ?? '';
        if (!words || pasted === '' || typing(event.target)) return;
        event.preventDefault();
        context.raise('words', { value: pasted });
        return;
      }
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
        words = reads['words'] === true;
        kinds = listed(reads['kinds']).map(kind => kind.toLowerCase());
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
