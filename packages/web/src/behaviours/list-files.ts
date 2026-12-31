import type { Behaviour } from './behaviour.ts';

/** What the page is told of one chosen file. No file is in it: a file is never kept in state (0158). */
interface Listed {
  readonly key: string;
  readonly at: number;
  readonly name: string;
  readonly bytes: number;
  readonly size: string;
  readonly sending: boolean;
  readonly sent: number;
}

/** A megabyte, as `maxsize` counts it. */
const MEGABYTE = 1_000_000;

/** A file's size in words the reader's own language writes, such as "1.2 MB". */
function sizeOf(bytes: number, language: string | undefined): string {
  const [amount, unit] = bytes >= MEGABYTE ? [bytes / MEGABYTE, 'megabyte'] : bytes >= 1000 ? [bytes / 1000, 'kilobyte'] : [bytes, 'byte'];
  return new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: unit === 'byte' ? 'long' : 'short', maximumFractionDigits: 1 }).format(amount);
}

/** Puts these files in a file control, in place of what it holds. */
export function holdFiles(input: HTMLInputElement, files: readonly File[]): void {
  const list = new DataTransfer();
  for (const file of files) list.items.add(file);
  input.files = list.files;
}

/**
 * `list-files`: tells the page what files a file field holds, each time that changes, as `list` with their names, their size in
 * bytes and in words, and how much of each is sent. A file larger than `maxsize` megabytes is taken out before the field reads them,
 * and `refused` says how many. The page draws the list from blocks of its own.
 */
export const behaviour: Behaviour = {
  name: 'list-files',
  attach(context) {
    const { element } = context;
    let most = 0;
    let sent: number | undefined;
    let refused = 0;
    let said = '';

    const tell = (): void => {
      const input = context.control();
      const files = input instanceof HTMLInputElement ? [...(input.files ?? [])] : [];
      const total = files.reduce((sum, file) => sum + file.size, 0);
      let before = 0;
      const language = element.closest('[lang]')?.getAttribute('lang') || undefined;
      const listed: Listed[] = files.map((file, at) => {
        // One share is of the whole send, and a form sends its files in turn, so each file has its part of it by its size.
        const share = sent === undefined ? 0 : file.size === 0 ? sent : Math.min(100, Math.max(0, Math.round((((sent / 100) * total - before) / file.size) * 100)));
        before += file.size;
        return { key: `${file.name}-${file.size}-${file.lastModified}-${at}`, at, name: file.name, bytes: file.size, size: sizeOf(file.size, language), sending: sent !== undefined, sent: share };
      });
      const now = JSON.stringify([listed, refused]);
      if (now === said) return;
      said = now;
      context.raise('list', { files: listed, refused });
    };

    /** Before the field reads what was chosen: the files too large for it are taken out. */
    const onChange = (event: Event): void => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
      const files = [...(input.files ?? [])];
      const kept = most > 0 ? files.filter(file => file.size <= most * MEGABYTE) : files;
      refused = files.length - kept.length;
      if (refused > 0) holdFiles(input, kept);
      queueMicrotask(tell);
    };
    element.addEventListener('change', onChange, true);

    return {
      update(reads) {
        most = typeof reads['maxsize'] === 'number' ? reads['maxsize'] : 0;
        const next = typeof reads['sent'] === 'number' && Number.isFinite(reads['sent']) ? reads['sent'] : undefined;
        if (next === sent) return;
        sent = next;
        queueMicrotask(tell);
      },
      detach() {
        element.removeEventListener('change', onChange, true);
      },
    };
  },
};
