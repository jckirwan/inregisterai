import type { CompositionNode } from '@inregister/definition';
import { ownValue } from '../own.ts';
import type { WebDefinition } from '../definition.ts';
import { stackKey } from '../render/local.ts';
import { overlayKeyIn } from '../render/resolve.ts';
import type { Scope } from '../render/resolve.ts';

/**
 * The server's half of an early press (issue 410): marks on the buttons whose press only opens or closes a window of the page,
 * and a small script for the page's head that answers those presses before the runtime has arrived. `../early-press.ts` hands
 * over to the runtime.
 */

/** On a control: the overlay its press opens or closes, by its id on the overlay stack, when the press does nothing else. */
export const EARLY_OPEN = 'data-ir-early-open';
export const EARLY_CLOSE = 'data-ir-early-close';
/** On an overlay such a control opens: that id. */
export const EARLY = 'data-ir-early';

/** On a set of tabs whose tabs do nothing else when pressed. The script may choose one early. */
export const EARLY_TAB = 'data-ir-early-tab';

/** Behaviours that leave their button's own press alone. With any other on the button, the press may do more, so it waits. */
const QUIET: readonly string[] = ['shortcut', 'hover-tip'];

/** Notes what each node drew, so the presses can be marked once the whole page is there. */
export interface EarlyMarks {
  drew(drawn: readonly Node[], node: CompositionNode, scope: Scope): void;
  /** Writes the marks. */
  mark(): void;
}

export function earlyMarks(source: WebDefinition): EarlyMarks {
  const controls: { readonly element: Element; readonly verb: 'open' | 'close'; readonly id: string }[] = [];
  const overlays = new Map<string, Element>();
  /** The sets of tabs, and every atom whose own press does something or may do more. */
  const tabs: Element[] = [];
  const busy = new Set<Element>();
  /** Atoms with a behaviour that works over what is in them, and what compositions whose use hears `press` drew. */
  const hearing = new Set<Node>();
  return {
    drew(drawn, node, scope) {
      const card = ownValue(source.entries, node.use ?? '');
      const [element] = drawn;
      if (card?.kind !== 'coded') {
        // A press inside bubbles to the page that placed the composition, which may do anything with it.
        if (node.on !== undefined && Object.hasOwn(node.on, 'press')) for (const one of drawn) hearing.add(one);
        return;
      }
      if (!(element instanceof Element)) return;
      const id = stackKey(node, scope, card);
      if (id !== undefined) overlays.set(id, element);
      const behaviours = (node.behaviours ?? []).map(one => one.use);
      if (behaviours.some(name => ownValue(source.behaviours, name)?.items === true)) hearing.add(element);
      const written = ownValue(node.on, 'press');
      if (written !== undefined || behaviours.some(name => !QUIET.includes(name) && name !== 'select-one' && name !== 'roving-focus')) busy.add(element);
      if (behaviours.includes('select-one')) tabs.push(element);
      const steps = written === undefined ? [] : Array.isArray(written) ? written : [written];
      const [only] = steps;
      // One that acts once is counted by the runtime, which would open it a second time.
      if (only === undefined || steps.length > 1 || only.once === true || behaviours.some(name => !QUIET.includes(name))) return;
      const verb = 'open' in only ? 'open' : 'close' in only ? 'close' : undefined;
      if (verb === undefined) return;
      const asked = overlayKeyIn(scope, (only as Record<typeof verb, string>)[verb]);
      if (asked !== undefined) controls.push({ element, verb, id: asked });
    },
    mark() {
      const heard = (element: Element): boolean => {
        for (let at: Node | null = element; at !== null; at = at.parentNode) if (hearing.has(at)) return true;
        return false;
      };
      for (const { element, verb, id } of controls) {
        const overlay = overlays.get(id);
        // A window that leaves the page usable is not opened early: the script would make it modal.
        // Nor is one that picks out the words of its first field: the runtime does that as it opens it.
        if (overlay === undefined || heard(element) || overlay.getAttribute('modal') === 'false' || overlay.getAttribute('selectfirst') === 'true') continue;
        element.setAttribute(verb === 'open' ? EARLY_OPEN : EARLY_CLOSE, id);
        overlay.setAttribute(EARLY, id);
      }
      for (const row of tabs) {
        if (busy.has(row) || [...busy].some(one => row.contains(one)) || (row.parentElement !== null && heard(row.parentElement))) continue;
        row.setAttribute(EARLY_TAB, '');
      }
    },
  };
}

/**
 * The script itself, as text, for a host that writes its own `<script>` (React's `dangerouslySetInnerHTML`) or allows a script by
 * its hash. Written short by hand, since every page carries it before its first paint, and as text, not a function turned into
 * text, so no site's bundler can put a helper of its own in it. What it does, in order:
 *
 * - It hears each click before the page does. `b` is the button pressed, `m` the atom it is in, `g` the page the server drew.
 *   A press outside such a page, on one the runtime has taken, or on a disabled control, is none of its business.
 * - A marked close closes the window it opened. A marked open opens the drawn `<dialog>` as the browser's modal window, with the
 *   first focus its overlay asks for, its held pictures let load and the page behind held still, as the runtime does.
 * - A tab of a marked set is chosen: `w` shows its panel, hides the others, lets its held pictures load (`i`), and marks it as chosen,
 *   which `select-one` starts from. A window that asks for its first tab each time it opens gets it.
 * - Any other press is remembered, the last one only. So is an open while a window is open, which the overlay stack would judge.
 *   A button that sends a form is left to the browser.
 * - What takes focus after a finger or a mouse is marked, and gets no focus ring, as `../quiet-focus.ts` does from then on (issue
 *   409). It is looked for in the tree the window is in, since the document sees only the host of a part (0051). `q` holds whether
 *   the last press was one, `m` what is marked. A key press takes the mark away.
 */
export const EARLY_PRESS =
  "(()=>{let r=document.documentElement,f=v=>{let t=v.composedPath(),q=s=>t.find(x=>x.matches?.(s)),b=q('button,ir-image[presses=true]'),m=q('[data-ir-made]'),g=q('[data-ir-page]'),k,d,a,x,l;" +
  "e.q=v.detail>0;if(!b||!m||m.localName=='div'||!g||e.l.includes(g)||b.matches('[aria-disabled=true],:disabled'))return;" +
  'if(e.d&&!e.d.open)e.u();' +
  'if(k=m.dataset.irEarlyClose){if(e.d&&e.k==k)e.d.close();return}' +
  "k=m.dataset.irEarlyOpen;d=k&&!e.d&&m.getRootNode().querySelector('[data-ir-early=\"'+k+'\"]>dialog');" +
  "if(l=q('[data-ir-early-tab]'))return w(l,b);" +
  "if(!d)return b.type=='submit'||(e.p=b);" +
  "b.focus({preventScroll:!0});e.d=d;e.c=b;e.k=k;e.o=r.style.overflow;r.style.overflow='hidden';d.onclose=()=>{d.open||(e.u(),h(d))};" +
  "d.querySelectorAll('[resettabs=true] [data-ir-early-tab]').forEach(l=>w(l,l.querySelector('[role=tab]')));" +
  'd.showModal();i(d);' +
  "a=d.parentNode.getAttribute('firstfocus');" +
  "if(a=='window'){d.tabIndex=-1;d.focus()}" +
  "else if((a=='body'||a=='footer')&&(x=d.querySelector('[data-ir-part='+a+']')))[...x.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]')].some(y=>y.tabIndex>=0&&(y.focus(),y.matches(':focus')));h(d)" +
  "},n=()=>e.m?.removeAttribute('data-ir-focus-quiet')," +
  "h=d=>{n();let x=d.getRootNode().activeElement;e.q&&x?.matches('body,input,select,textarea,[contenteditable]')==!1&&(e.m=x).setAttribute('data-ir-focus-quiet','')}," +
  "i=o=>o.querySelectorAll('img[data-ir-src]').forEach(x=>{x.checkVisibility?.()==!1||(x.src=x.dataset.irSrc)})," +
  "w=(l,b)=>l.querySelectorAll('[role=tab]').forEach(x=>{let p=l.getRootNode().getElementById(x.getAttribute('aria-controls'));x.setAttribute('aria-selected',x==b);if(p)p.hidden=x!=b,i(p)})," +
  "y=()=>{e.q=!1;n()}," +
  "e=window.irEarly={l:[],u(){if(e.d){e.d.onclose=null;r.style.overflow=e.o;e.d=void 0}},s(){removeEventListener('click',f,!0);removeEventListener('keydown',y,!0)}};" +
  "addEventListener('click',f,!0);addEventListener('keydown',y,!0)})()";

/**
 * The `<script>` for the head of a page drawn with `renderPageToHtml`, so a press works before the runtime has arrived. Give the
 * page's nonce when its content security policy asks for one.
 */
export function earlyPress(options: { readonly nonce?: string } = {}): string {
  const nonce = options.nonce === undefined ? '' : ` nonce="${options.nonce.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)}"`;
  return `<script${nonce}>${EARLY_PRESS}</script>`;
}
