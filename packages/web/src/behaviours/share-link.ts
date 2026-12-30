import { isSafeAddress } from '../address.ts';
import { copyWords } from './copy.ts';
import { text, type Behaviour } from './behaviour.ts';

/** The whole address to share: the one given, read against this page, or this page's own. Nothing for one that is not a web page. */
function addressOf(to: string): string | undefined {
  if (to !== '' && !isSafeAddress(to)) return undefined;
  const address = new URL(to === '' ? document.location.href : to, document.baseURI);
  return address.protocol === 'https:' || address.protocol === 'http:' ? address.href : undefined;
}

/**
 * `share-link`: a press opens the device's own way to share, with a link and its title. `shared` is raised once the person has
 * shared it. Where the browser has none, as on many computers, the link is copied and `copied` is raised, so the page can say
 * which. `failed` is raised when neither worked. A person who closes the share window without sharing raises nothing.
 */
export const behaviour: Behaviour = {
  name: 'share-link',
  attach(context) {
    let to = '';
    let title = '';
    let attached = true;
    const share = async (): Promise<'shared' | 'copied' | 'failed' | undefined> => {
      const url = addressOf(to);
      if (url === undefined) return 'failed';
      const link: ShareData = { url, ...(title === '' ? {} : { title }) };
      const device = globalThis.navigator;
      if (typeof device?.share !== 'function' || (typeof device.canShare === 'function' && !device.canShare(link))) return (await copyWords(url)) ? 'copied' : 'failed';
      try {
        await device.share(link);
        return 'shared';
      } catch (problem) {
        // The person closed it.
        return (problem as { name?: unknown } | null)?.name === 'AbortError' ? undefined : 'failed';
      }
    };
    const go = (): void => {
      if (context.control().hasAttribute('data-ir-disabled')) return;
      void share().then(what => {
        if (attached && what !== undefined) void context.raise(what);
      });
    };
    context.element.addEventListener('click', go);
    return {
      update(reads) {
        to = text(reads['to']).trim();
        title = text(reads['title']);
      },
      detach() {
        attached = false;
        context.element.removeEventListener('click', go);
      },
    };
  },
};
