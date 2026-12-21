import type { Page } from 'playwright';

/**
 * Every frame from an action to a settled page (#276): a box that is placed beside its anchor (it ends with `data-ir-side`) must
 * never be drawn, in any frame, anywhere but where it ends up. A frame is sampled in `requestAnimationFrame`, which runs just before
 * that frame is drawn, so what it sees is what the person sees. Layout shifts the browser reports are kept as well.
 */
export interface Sample {
  readonly frame: number;
  readonly at: number;
  readonly id: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly position: string;
}

export interface Trace {
  readonly samples: readonly Sample[];
  /** Where each placed box ends up, by id. */
  readonly final: Readonly<Record<number, { left: number; top: number; width: number; height: number }>>;
  readonly shifts: readonly { value: number; at: number }[];
}

/** Starts watching every frame. Call before the action. */
export async function watch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const state = { running: true, frame: 0, samples: [] as unknown[], shifts: [] as unknown[], start: performance.now(), count: 0, ids: new WeakMap<Element, number>() };
    Reflect.set(window, 'frames', state);
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) state.shifts.push({ value: Reflect.get(entry, 'value'), at: Math.round(entry.startTime - state.start) });
      }).observe({ type: 'layout-shift', buffered: false });
    } catch {
      // A browser with no layout-shift entries: the frame samples still hold.
    }
    const next = (): void => {
      if (!state.running) return;
      state.frame += 1;
      for (const one of document.querySelectorAll('ir-card, ir-overlay, ir-popover')) {
        const id = state.ids.get(one) ?? ++state.count;
        state.ids.set(one, id);
        if (!(one as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const box = one.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        state.samples.push({ frame: state.frame, at: Math.round(performance.now() - state.start), id, left: box.left, top: box.top, width: box.width, height: box.height, position: getComputedStyle(one).position });
      }
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
}

/** Stops watching and hands back what was seen, with where each placed box ended up. */
export async function stop(page: Page): Promise<Trace> {
  return page.evaluate(() => {
    const state = Reflect.get(window, 'frames') as { running: boolean; samples: Sample[]; shifts: { value: number; at: number }[]; ids: WeakMap<Element, number> };
    state.running = false;
    const final: Record<number, { left: number; top: number; width: number; height: number }> = {};
    document.querySelectorAll('ir-card, ir-overlay, ir-popover').forEach(one => {
      const id = state.ids.get(one);
      const box = one.getBoundingClientRect();
      if (id !== undefined && one.hasAttribute('data-ir-side') && box.width > 0) final[id] = { left: box.left, top: box.top, width: box.width, height: box.height };
    });
    return { samples: state.samples, final, shifts: state.shifts };
  });
}

/** What went wrong in a trace, one line each: a placed box drawn off its final place, and any layout shift. */
export function judge(trace: Trace, within = 1.5): string[] {
  const said: string[] = [];
  const ids = Object.keys(trace.final).map(Number);
  if (ids.length === 0) said.push('no placed box was ever drawn open');
  for (const id of ids) {
    const want = trace.final[id]!;
    const mine = trace.samples.filter(one => one.id === id);
    const bad = mine.find(one => Math.abs(one.left - want.left) > within || Math.abs(one.top - want.top) > within);
    if (bad !== undefined) said.push(`frame ${bad.frame} (${bad.at}ms): box ${id} drawn at ${Math.round(bad.left)},${Math.round(bad.top)} (${bad.position}), not at ${Math.round(want.left)},${Math.round(want.top)}`);
  }
  for (const shift of trace.shifts) if (shift.value > 0) said.push(`layout shift ${shift.value.toFixed(4)} at ${shift.at}ms`);
  return said;
}

/** What went wrong as a box goes away: any frame in which it is drawn off the place it was open in. */
export function judgeLeaving(trace: Trace, was: readonly { left: number; top: number }[], within = 1.5): string[] {
  const said: string[] = [];
  for (const one of trace.samples) {
    if (!was.some(box => Math.abs(one.left - box.left) <= within && Math.abs(one.top - box.top) <= within)) {
      said.push(`leaving, frame ${one.frame} (${one.at}ms): box ${one.id} drawn at ${Math.round(one.left)},${Math.round(one.top)}, not where it was open`);
      break;
    }
  }
  for (const shift of trace.shifts) if (shift.value > 0) said.push(`layout shift ${shift.value.toFixed(4)} on the way out, at ${shift.at}ms`);
  return said;
}
