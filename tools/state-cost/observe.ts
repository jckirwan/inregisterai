/**
 * Watching one change in the browser (issue 277): which parts of the page it touched, what it took out and put back, and
 * what it cost the browser (layout shift and long tasks). The judging is in `report.ts`.
 */
import type { Seen } from './report.ts';
import { PARTS } from './page.ts';

const label = (node: Node): string => (node instanceof Element ? node.localName : node.nodeName.toLowerCase());

/** The root stack of the page: its children are the parts, in the order of `PARTS`. */
function partsOf(host: Element): Element[] {
  return [...(host.firstElementChild?.children ?? [])];
}

/** The name of the part a node is in, or undefined for a node outside every part. */
function partAt(host: Element, node: Node): string | undefined {
  const parts = partsOf(host);
  for (let at: Node | null = node; at !== null; at = at.parentNode) {
    const index = parts.indexOf(at as Element);
    if (index !== -1) return PARTS[index];
  }
  return undefined;
}

export interface Watch {
  /** Stops watching and says what was seen. */
  end(): Promise<Seen>;
}

const frame = (): Promise<void> => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * Starts watching `host`. `readers` are the parts that may change, and `hostMarks` the attributes of the page's own element
 * that may (the mark of calls still on their way).
 */
export function watch(host: HTMLElement, readers: readonly string[], hostMarks: readonly string[], first = false): Watch {
  const before = new Map<Element, string | undefined>([...host.querySelectorAll('*')].map(element => [element, partAt(host, element)]));
  const records: MutationRecord[] = [];
  const mutations = new MutationObserver(found => records.push(...found));
  mutations.observe(host, { subtree: true, childList: true, attributes: true, characterData: true });
  let shift = 0;
  let tasks = 0;
  let taskMs = 0;
  const shifts = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) if (!(entry as unknown as { hadRecentInput: boolean }).hadRecentInput) shift += (entry as unknown as { value: number }).value;
  });
  const longs = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      tasks += 1;
      taskMs += entry.duration;
    }
  });
  // A browser that does not report a kind counts nothing, which is not the same as none: the judging says so.
  const unreported: string[] = [];
  for (const [type, observer] of [['layout-shift', shifts], ['longtask', longs]] as const) {
    if (PerformanceObserver.supportedEntryTypes.includes(type)) observer.observe({ type, buffered: false });
    else unreported.push(type);
  }
  return {
    async end() {
      // A frame or two, so layout shifts and long tasks are delivered, then take what the observers hold.
      await frame();
      await frame();
      records.push(...mutations.takeRecords());
      mutations.disconnect();
      for (const observer of [shifts, longs]) {
        for (const entry of observer.takeRecords()) {
          if (entry.entryType === 'layout-shift' && !(entry as unknown as { hadRecentInput: boolean }).hadRecentInput) shift += (entry as unknown as { value: number }).value;
          if (entry.entryType === 'longtask') {
            tasks += 1;
            taskMs += entry.duration;
          }
        }
        observer.disconnect();
      }
      const touched = new Set<string>();
      const outside: string[] = [];
      const removedNodes = new Set<Node>();
      const addedNodes = new Set<Node>();
      let added = 0;
      let removed = 0;
      let written = 0;
      for (const record of records) {
        const part = partAt(host, record.target);
        if (first) {
          // First paint: the page is made from nothing, so there is no part to stay out of. Only what is taken out matters.
        } else if (part === undefined) {
          const allowed = record.type === 'attributes' && record.target === host && hostMarks.includes(record.attributeName ?? '');
          if (!allowed) outside.push(`${record.type}${record.attributeName === null ? '' : ` ${record.attributeName}`} on ${label(record.target)}`);
        } else if (readers.includes(part)) touched.add(part);
        else {
          touched.add(part);
          outside.push(`${record.type} in ${part} on ${label(record.target)}`);
        }
        if (record.type === 'childList') {
          added += record.addedNodes.length;
          removed += record.removedNodes.length;
          for (const node of record.removedNodes) removedNodes.add(node);
          for (const node of record.addedNodes) addedNodes.add(node);
        } else written += 1;
      }
      const drawnTwice = first ? [...removedNodes].filter(node => node instanceof Element && !isBusy(node)).map(label) : [];
      const putBack = [...removedNodes].filter(node => addedNodes.has(node)).map(label);
      const now = new Set(host.querySelectorAll('*'));
      // A part is known by where the element was before the change: once it is taken out it is in no part.
      const lostOutside = first ? [] : [...before.keys()]
        .filter(element => !now.has(element))
        .filter(element => !readers.includes(before.get(element) ?? ''))
        .map(label);
      return {
        records: records.length,
        added,
        removed,
        written,
        touched: [...touched],
        outside,
        putBack,
        lostOutside: [...new Set(lostOutside)],
        layoutShift: shift,
        longTasks: tasks,
        longTaskMs: taskMs,
        unreported,
        moved: [],
        drawnTwice,
      };
    },
  };
}

/** The box of each part, rounded, as the browser draws it now. */
export function boxes(host: Element): Record<string, string> {
  const result: Record<string, string> = {};
  partsOf(host).forEach((part, index) => {
    const box = part.getBoundingClientRect();
    result[PARTS[index] ?? String(index)] = [box.left, box.top, box.width, box.height].map(Math.round).join(',');
  });
  return result;
}

/** Whether a node is, or is inside, the placeholder for a call on its way. */
export const isBusy = (node: Node): boolean => node instanceof Element && node.closest('ir-busy') !== null;
