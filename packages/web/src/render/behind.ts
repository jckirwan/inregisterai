/**
 * The colour behind a framed page (issue 146): what shows past the page's edge, or when it is pulled past its end.
 *
 * The document takes the surface of the brand the page is drawn in, so the drawer writes that brand on the document's root and
 * the brand stylesheet has one plain rule for each brand. The stylesheet could find the page itself with `:root:has(...)`, and
 * did. But the root holds every brand setting, and all that is drawn inherits them, so each small change on the page, such as a
 * menu closing, had the browser style the whole page again (issue 375).
 */
import { followBrand } from '../blocks/pictures.ts';
import { onceWhole } from '../blocks/once-whole.ts';

/** On the document's root: the brand of the section the page is in, or nothing when it is in the document's own. */
export const BEHIND = 'data-ir-behind';

const framed = new Set<HTMLElement>();

/** Writes the brand of the last framed page on the document. A page inside a shadow root is a part, and paints only itself. */
function write(doc: Document): void {
  const page = [...framed].filter(one => one.isConnected && one.getRootNode() === doc).at(-1);
  const brand = page === undefined ? undefined : (page.closest('[data-brand]')?.getAttribute('data-brand') ?? '');
  const root = doc.documentElement;
  if (brand === undefined) root.removeAttribute(BEHIND);
  else if (root.getAttribute(BEHIND) !== brand) root.setAttribute(BEHIND, brand);
}

/** Paints the document behind a page, or stops when the page draws no frame or has gone. */
export function paintBehind(page: HTMLElement, wanted: boolean): void {
  const doc = page.ownerDocument;
  if (!wanted) {
    if (!framed.delete(page)) return;
    followBrand(page, undefined);
    write(doc);
    return;
  }
  const again = (): void => {
    if (!framed.has(page)) return;
    write(doc);
    followBrand(page, () => write(doc));
  };
  framed.add(page);
  if (page.isConnected) again();
  else onceWhole(page, again);
}
