import { partAt, text, type Behaviour } from './behaviour.ts';

/** The file each kind makes. The list is closed: nothing a browser or a system would run is ever made. */
const KINDS = {
  text: { type: 'text/plain;charset=utf-8', ending: 'txt' },
  csv: { type: 'text/csv;charset=utf-8', ending: 'csv' },
  json: { type: 'application/json', ending: 'json' },
  picture: { type: 'image/svg+xml', ending: 'svg' },
} as const;

/** The looks of a drawing that are written into a saved picture, since its stylesheet does not go with it. */
const LOOKS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];

/** A name for a file with no folder, no control character and no ending of its own but the kind's. */
export function fileName(given: string, ending: string): string {
  const plain = given.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]+/g, ' ').trim().replace(/^[.\s]+/, '').replace(new RegExp(`\\.${ending}$`, 'i'), '').slice(0, 80).trim();
  return `${plain === '' ? 'download' : plain}.${ending}`;
}

/** One cell of a CSV file. A cell a spreadsheet would read as a formula starts with an apostrophe, so it is read as words. */
function cell(value: unknown): string {
  let words = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value !== 'number' && /^[=+\-@\t\r\n]/.test(words)) words = `'${words}`;
  // A spreadsheet may split on `;` or a tab, by its locale, so a cell that holds one is quoted as for a comma.
  return /[",;\t\r\n]/.test(words) ? `"${words.replace(/"/g, '""')}"` : words;
}

/** Rows as CSV, with a first line of headings. `columns` picks the fields and their order; left out, the first row's. */
export function csv(rows: readonly unknown[], columns: readonly string[], headings: readonly string[]): string {
  const fields = columns.length > 0 ? columns : Object.keys((rows[0] ?? {}) as object);
  const head = fields.map((field, index) => cell(headings[index] ?? field)).join(',');
  const body = rows.map(row => fields.map(field => cell((row as Readonly<Record<string, unknown>> | null)?.[field])).join(','));
  return [head, ...body].join('\r\n');
}

const words = (value: unknown): string[] => (Array.isArray(value) ? value.map(text) : []);

/** The drawing in a part as a picture file: its canvas, or a copy of its largest drawing with its looks written in. */
async function picture(part: HTMLElement): Promise<{ blob: Blob; ending: string } | undefined> {
  const canvas = part.querySelector('canvas');
  if (canvas !== null) {
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'));
    return blob === null ? undefined : { blob, ending: 'png' };
  }
  const drawing = [...part.querySelectorAll('svg')].sort((a, b) => b.getElementsByTagName('*').length - a.getElementsByTagName('*').length)[0];
  if (drawing === undefined) return undefined;
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  const from = [drawing, ...drawing.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((one, index) => {
    const style = getComputedStyle(from[index] as Element);
    for (const look of LOOKS) {
      const value = style.getPropertyValue(look);
      if (value !== '') (one as SVGElement).style.setProperty(look, value);
    }
  });
  for (const one of copy.querySelectorAll('script, foreignObject')) one.remove();
  for (const one of [copy, ...copy.querySelectorAll('*')]) {
    for (const name of one.getAttributeNames()) if (name.startsWith('on') || (/href$/.test(name) && !(one.getAttribute(name) ?? '').startsWith('#'))) one.removeAttribute(name);
  }
  const box = drawing.getBoundingClientRect();
  copy.setAttribute('width', String(Math.round(box.width)));
  copy.setAttribute('height', String(Math.round(box.height)));
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return { blob: new Blob([new XMLSerializer().serializeToString(copy)], { type: KINDS.picture.type }), ending: 'svg' };
}

/**
 * `save-file`: a press saves a file the browser makes: words, rows as CSV, data as JSON, or the drawing in a part as a picture.
 * It raises `saved` once the file is handed to the browser, and `failed` when there is nothing to save. No address from content is
 * followed, and the file's kind comes from a closed list.
 */
export const behaviour: Behaviour = {
  name: 'save-file',
  attach(context) {
    const { element } = context;
    let reads: Readonly<Record<string, unknown>> = {};
    let attached = true;
    const make = async (): Promise<{ blob: Blob; ending: string } | undefined> => {
      const kind = text(reads['kind']);
      if (kind === 'picture') {
        const part = partAt(element, reads['part']);
        return part === null ? undefined : picture(part);
      }
      const rows = Array.isArray(reads['rows']) ? (reads['rows'] as unknown[]) : undefined;
      if (kind === 'csv') {
        // The mark at the start has a spreadsheet read the file as UTF-8.
        return rows === undefined || rows.length === 0 ? undefined : { blob: new Blob(['\ufeff', csv(rows, words(reads['columns']), words(reads['headings']))], { type: KINDS.csv.type }), ending: 'csv' };
      }
      if (kind === 'json') {
        const data = rows ?? text(reads['text']);
        return data === '' ? undefined : { blob: new Blob([JSON.stringify(data, null, 2)], { type: KINDS.json.type }), ending: 'json' };
      }
      const said = text(reads['text']);
      return kind !== 'text' || said === '' ? undefined : { blob: new Blob([said], { type: KINDS.text.type }), ending: 'txt' };
    };
    const go = (): void => {
      if (context.control().hasAttribute('data-ir-disabled')) return;
      void make()
        .catch(() => undefined)
        .then(file => {
          if (!attached) return;
          if (file === undefined) {
            void context.raise('failed');
            return;
          }
          const link = element.ownerDocument.createElement('a');
          link.href = URL.createObjectURL(file.blob);
          link.download = fileName(text(reads['name']), file.ending);
          link.click();
          // The browser reads the file after the press; it is let go once it has had the time to.
          setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
          void context.raise('saved');
        });
    };
    element.addEventListener('click', go);
    return {
      update(next) {
        reads = next;
      },
      detach() {
        attached = false;
        element.removeEventListener('click', go);
      },
    };
  },
};
