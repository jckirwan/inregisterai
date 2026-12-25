/**
 * A site's own atom, in a real DOM (happy-dom): a list handed to it as a property, and a new brand. Run in its own process
 * by `own-atoms.test.ts`. It prints one JSON line of what it saw.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'navigator', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));
const sockets: { say(key: string): void }[] = [];
Reflect.set(globalThis, 'WebSocket', class {
  readyState = 1;
  #message: ((event: { data: string }) => void) | undefined;
  constructor() {
    let version = 0;
    sockets.push({ say: key => this.#message?.({ data: JSON.stringify({ v: 1, type: 'state', key, version: ++version, value: `${key} ${version}` }) }) });
  }
  addEventListener(type: string, listener: (event: { data: string }) => void): void {
    if (type === 'message') this.#message = listener;
  }
  send(): void {}
  close(): void {}
});

const { IrBlock, reflect } = await import('../../src/blocks/base.ts');
const { followRegistry } = await import('../../src/follow.ts');
const tick = (): Promise<unknown> => new Promise(done => setTimeout(done, 5));

let draws = 0;
class Rows extends IrBlock {
  static readonly observedAttributes = ['rows'] as const;
  declare rows: unknown;
  protected override readonly drawsOnBrand = true;
  protected override update(): void {
    draws++;
    this.textContent = Array.isArray(this.rows) ? this.rows.join(',') : `text:${String(this.rows)}`;
  }
}
reflect(Rows);

const out: Record<string, unknown> = {};
// Set before the element is defined.
const early = document.createElement('x-rows') as Rows;
early.rows = ['a', 'b'];
document.body.append(early);
customElements.define('x-rows', Rows);
out['early'] = early.textContent;
early.rows = ['c'];
out['again'] = early.textContent;
early.rows = { not: 'a list' };
out['object'] = early.textContent;
early.setAttribute('rows', 'plain');
out['attribute'] = early.textContent;
early.rows = ['d'];
out['back'] = [early.textContent, early.hasAttribute('rows')];
early.rows = null;
out['cleared'] = early.textContent;
early.remove();

const late = document.createElement('x-rows') as Rows;
document.body.append(late);
const drawn = async (change: () => void): Promise<number> => {
  const before = draws;
  change();
  await tick();
  return draws - before;
};
out['event'] = await drawn(() => document.dispatchEvent(new CustomEvent('ir-brand')));
out['dataBrand'] = await drawn(() => document.documentElement.setAttribute('data-brand', 'b'));
followRegistry('http://registry.example', { keys: ['brands', 'definition'], onState: () => undefined });
out['followed'] = await drawn(() => sockets[0]!.say('brands'));
out['otherKey'] = await drawn(() => sockets[0]!.say('definition'));
late.remove();
out['removed'] = await drawn(() => document.dispatchEvent(new CustomEvent('ir-brand')));

console.log(JSON.stringify(out));
process.exit(0);
