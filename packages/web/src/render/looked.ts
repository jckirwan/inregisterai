/**
 * What has changed on a page since it was looked over (issue 543). A page a server drew is read while its atoms wake, a turn before
 * the drawer takes it over, and what was read then is only good for what has not changed since. That is not taken on trust: the
 * browser writes down every change to the page's elements from the look on, and hands the list over at once when it is asked. So what
 * changed is read again, whoever changed it, and a page whose list is lost or very long is read again whole.
 */

/** Changes past this many cost more to go through than the page does to read. */
const MANY = 4000;

export interface Changes {
  /** Every change since the last time this was asked. Nothing when they are not all known: then everything may have changed. */
  since(): readonly MutationRecord[] | undefined;
  /** Stops writing them down. */
  end(): void;
}

/** Follows the changes to an element and to all in it, its shadow roots left out. Nothing where the browser cannot. */
export function followChanges(root: Node): Changes | undefined {
  if (typeof MutationObserver !== 'function') return undefined;
  let list: MutationRecord[] | undefined = [];
  const add = (records: readonly MutationRecord[]): void => {
    if (list === undefined) return;
    if (list.length + records.length > MANY) {
      list = undefined;
      watch.disconnect();
    } else for (const record of records) list.push(record);
  };
  const watch = new MutationObserver(add);
  watch.observe(root, { attributes: true, childList: true, subtree: true });
  return {
    since() {
      add(watch.takeRecords());
      const all = list;
      if (list !== undefined) list = [];
      return all;
    },
    end() {
      list = undefined;
      watch.disconnect();
    },
  };
}
