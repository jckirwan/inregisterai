/**
 * The script of the parts check's document (`parts.ts`). It runs a plan the check hands in on `window.partsPlan`: each part
 * mounts with `mountPart`, as a part built apart would, and a part's own bundle may put its own copy of a stylesheet on the
 * page first. What each step threw is kept on `window.partsErrors`, so the check can hold development mode to its refusals.
 */
import { defineBlocks, mountPart, renderPage } from '../../packages/web/src/index.ts';
import { whenStill } from './still.ts';
import type { Part, StylesheetMode } from '../../packages/web/src/index.ts';

/** One thing that happens on the page, in order. */
export type PartStep =
  /** A part's own bundle puts its own copy of a sheet on the page, as a `<style>`. */
  | { readonly add: string }
  /** A part mounts, in the page or in its own shadow root, handing in the sheets it was given by id. */
  | { readonly mount: 'A' | 'B'; readonly shadow?: boolean; readonly brand?: string | null; readonly css?: string; readonly brands?: string }
  /** A part unloads. */
  | { readonly dispose: 'A' | 'B' };

export interface PartsPlan {
  readonly mode: StylesheetMode;
  readonly sheets: Readonly<Record<string, string>>;
  readonly steps: readonly PartStep[];
}

const PAGES = { A: 'atoms-page', B: 'home-page' } as const;

defineBlocks();
const plan = Reflect.get(window, 'partsPlan') as PartsPlan;
const parts = new Map<string, Part>();
const errors: string[] = [];
for (const step of plan.steps) {
  const label = JSON.stringify(step);
  try {
    if ('add' in step) {
      const style = document.createElement('style');
      style.id = step.add;
      style.textContent = plan.sheets[step.add] ?? '';
      document.head.append(style);
    } else if ('mount' in step) {
      const section = document.querySelector<HTMLElement>(`[data-part="${step.mount}"]`);
      if (section === null) throw new Error(`no part ${step.mount}`);
      if (step.brand === null) section.removeAttribute('data-brand');
      else if (step.brand !== undefined) section.setAttribute('data-brand', step.brand);
      // In the page, the part draws into its own element inside the section; in a shadow root, the section is the host.
      const inner = section.querySelector<HTMLElement>('[data-draw]');
      if (step.shadow === true) inner?.remove();
      const host = step.shadow === true ? section : inner;
      if (host === null) throw new Error(`no element to draw part ${step.mount} into`);
      const page = PAGES[step.mount];
      parts.set(
        step.mount,
        mountPart(host, {
          shadow: step.shadow === true,
          mode: plan.mode,
          ...(step.css === undefined ? {} : { css: plan.sheets[step.css] ?? '' }),
          ...(step.brands === undefined ? {} : { brands: plan.sheets[step.brands] ?? '' }),
          draw: root => void renderPage(root, { page }),
        }),
      );
    } else parts.get(step.dispose)?.dispose();
  } catch (problem) {
    errors.push(`${label}: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
}
Reflect.set(window, 'partsErrors', errors);
// The blocks finish drawing on the next turns (icons, measured sizes): the page is measured once it is still.
Reflect.set(window, 'whenStill', whenStill);
void whenStill().then(() => Reflect.set(window, 'drawn', true));
