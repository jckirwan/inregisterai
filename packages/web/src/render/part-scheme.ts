/**
 * The side a page is held to (`data-color-scheme`, 0130), kept on the hosts the drawer makes for parts (0051). A part's own
 * sheet cannot see the page's root, so its host says it too. A host a site has given a side of its own keeps it.
 */
export const SCHEME = 'data-color-scheme';
/** On a host whose side is the page's, so it follows the page and a site's own is left alone. */
const COPIED = 'data-ir-scheme';

const watched = new WeakSet<Document>();

function copy(root: Element, host: Element): void {
  if (host.hasAttribute(SCHEME) && !host.hasAttribute(COPIED)) return;
  const value = root.getAttribute(SCHEME);
  if (value === null) {
    host.removeAttribute(SCHEME);
    host.removeAttribute(COPIED);
    return;
  }
  host.setAttribute(SCHEME, value);
  host.setAttribute(COPIED, '');
}

function copyAll(root: Element, within: ParentNode): void {
  for (const host of within.querySelectorAll('[data-ir-part]')) {
    copy(root, host);
    if (host.shadowRoot !== null) copyAll(root, host.shadowRoot);
  }
}

export function keepScheme(host: Element): void {
  const doc = host.ownerDocument;
  const root = doc?.documentElement;
  if (root === undefined || root === null) return;
  copy(root, host);
  if (watched.has(doc) || typeof MutationObserver !== 'function') return;
  watched.add(doc);
  new MutationObserver(() => copyAll(root, doc)).observe(root, { attributes: true, attributeFilter: [SCHEME] });
}
