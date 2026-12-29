import { HOLD_STARTED } from '../blocks/hold.ts';
import type { HoldStarted } from '../blocks/hold.ts';
import { madeIn } from '../blocks/root.ts';
import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `hold-unsaved`: a form a person has changed and not sent is not lost by a slip. Its first change raises `unsaved` with `unsaved`
 * true, and a send that works raises it with false. In between, closing the tab or loading another page has the browser ask, in its
 * own words. A press on a link that would leave the page is held, and `leave` is raised with the link's address, so the page can
 * ask in its own window. A press on a link inside the part `asking` points at, that window, goes through.
 *
 * Nothing is listened for on the window while there is nothing to lose, so the browser can still keep the page for its back button.
 * A link that opens a new tab, a download and a link to a place on this same page lose nothing, and are left alone.
 */
export const behaviour: Behaviour = {
  name: 'hold-unsaved',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    const view = doc.defaultView;
    let asking: unknown;
    let unsaved = false;
    /** Goes up with each change, so a send that ends after more was typed does not call that saved. */
    let changes = 0;
    let held = false;

    const onUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      // Older browsers ask only when this is set.
      event.returnValue = true;
    };
    const set = (now: boolean): void => {
      if (unsaved === now) return;
      unsaved = now;
      if (now) {
        view?.addEventListener('beforeunload', onUnload);
        doc.addEventListener('click', onLink, true);
      } else {
        view?.removeEventListener('beforeunload', onUnload);
        doc.removeEventListener('click', onLink, true);
      }
      context.raise('unsaved', { unsaved: now });
    };
    function onLink(event: MouseEvent): void {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.composedPath().find((one): one is HTMLAnchorElement => one instanceof HTMLAnchorElement && one.hasAttribute('href'));
      if (link === undefined || (link.target !== '' && link.target !== '_self') || link.hasAttribute('download')) return;
      const to = new URL(link.href, doc.baseURI);
      const here = new URL(doc.location.href);
      if (to.protocol !== 'https:' && to.protocol !== 'http:') return;
      if (to.origin === here.origin && to.pathname === here.pathname && to.search === here.search && to.hash !== '') return;
      // A person who was asked, and said to go, is let go, and the browser does not ask again.
      if (madeIn(event, partAt(element, asking))) return set(false);
      event.preventDefault();
      event.stopPropagation();
      // The link's own address, as written, so a page on this site is still named by its path.
      context.raise('leave', { to: link.getAttribute('href') ?? '' });
    }
    const onChange = (event: Event): void => {
      if (!(event.target instanceof Element) || event.target.closest('input, select, textarea, [contenteditable]') === null) return;
      changes += 1;
      set(true);
    };
    const onHold = (event: Event): void => {
      const at = changes;
      held = true;
      void (event as CustomEvent<HoldStarted>).detail.run.then(worked => {
        if (worked !== false && changes === at) set(false);
      }, () => undefined);
    };
    // A form whose send starts no call has nothing to wait for: it is sent once the page has answered.
    const onSubmit = (event: Event): void => {
      if (event.target !== element) return;
      held = false;
      queueMicrotask(() => {
        if (!held) set(false);
      });
    };
    element.addEventListener('input', onChange);
    element.addEventListener('submit', onSubmit);
    element.addEventListener(HOLD_STARTED, onHold);
    return {
      update(reads) {
        asking = reads['asking'];
      },
      detach() {
        element.removeEventListener('input', onChange);
        element.removeEventListener('submit', onSubmit);
        element.removeEventListener(HOLD_STARTED, onHold);
        view?.removeEventListener('beforeunload', onUnload);
        doc.removeEventListener('click', onLink, true);
      },
    };
  },
};
