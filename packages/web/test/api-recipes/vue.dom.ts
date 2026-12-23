/**
 * Runs the Vue recipe's composables with real Vue and Pinia, in its own process, for `vue.test.ts`: `mounted` in a fake
 * DOM (happy-dom), `server` with no window at all. It prints one JSON line.
 */
import { Window } from 'happy-dom';

const mode = process.argv[2];
if (mode === 'mounted') {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'SVGElement', 'Element', 'Node', 'Text', 'Comment', 'Event'] as const) {
    Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
  }
}
const errors: string[] = [];
console.warn = console.error = (...said: unknown[]): void => void errors.push(said.map(String).join(' '));

const { createApp, createSSRApp, defineComponent, effectScope, h, nextTick } = await import('vue');
const { createPinia, defineStore } = await import('pinia');
const { contractKey, useName, useQuery } = await import('../../../../recipes/api-vue/use-contract.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
type Call = import('@inregister/definition').Call;
type Layer = import('../../../../recipes/api-vue/use-contract.ts').Layer;

const CALLS = { 'books.list': { purpose: 'x', backend: { method: 'GET', path: '/books' }, returns: { type: 'object', properties: { q: { type: 'string' } } } } } as unknown as Record<string, Call>;
const asked: string[] = [];
const waiting: (() => void)[] = [];
let holdAnswers = false;
const answers: unknown[] = [];
const client = {
  async call(_name: string, input: unknown) {
    const { q } = input as { q: string };
    asked.push(q);
    if (holdAnswers) await new Promise<void>(resolve => waiting.push(resolve));
    const answer = { q };
    answers.push(answer);
    return answer;
  },
};
const layer = createContractLayer({ client: client as never, state: {}, actions: {}, calls: CALLS, plan: { owners: {}, names: {}, always: [], pages: {} }, keepAs: 'api-vue' });

// The real layer fits the part the recipe asks for.
const fits: Layer = layer;

// Counts who is listening, through the layer's own handles.
let listening = 0;
const inputs: unknown[] = [];
const counted: Layer = {
  ...fits,
  query(call, input) {
    inputs.push(input);
    const handle = layer.query(call, input);
    return {
      ...handle,
      subscribe(listener) {
        listening += 1;
        const stop = handle.subscribe(listener);
        return () => {
          listening -= 1;
          stop();
        };
      },
    };
  },
};

/** UI state stays in Pinia. It drives the question and holds no answer. */
const useFilter = defineStore('filter', { state: () => ({ form: { q: 'a' }, other: 0 }) });

let draws = 0;
let shown: unknown;
const Books = defineComponent({
  setup() {
    const filter = useFilter();
    const { data, status } = useQuery('books.list', () => filter.form);
    return () => {
      draws += 1;
      shown = data.value;
      return h('p', `${status.value}:${(data.value as { q?: string } | undefined)?.q ?? 'pending'}`);
    };
  },
});
const flush = async (): Promise<void> => {
  for (let turn = 0; turn < 3; turn += 1) {
    await new Promise(resolve => setTimeout(resolve, 2));
    await nextTick();
  }
};

if (mode === 'server') {
  const { renderToString } = await import('vue/server-renderer');
  const app = createSSRApp(Books);
  app.use(createPinia()).provide(contractKey, counted);
  const html = await renderToString(app);
  await flush();
  console.log(JSON.stringify({ html, asked: asked.length, listening }));
  process.exit(0);
}

const pinia = createPinia();
const mount = (component: ReturnType<typeof defineComponent>, over: Layer = counted) => {
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp(component);
  app.use(pinia).provide(contractKey, over);
  app.mount(host as unknown as Element);
  return { host, app };
};
const books = mount(Books);
const filter = useFilter(pinia);
await flush();
const first = { text: books.host.textContent, sameObject: shown === answers[0], asked: [...asked] };
filter.form.q = 'b';
await flush();
const changed = { text: books.host.textContent, asked: [...asked], listening };
const copied = inputs.every(input => input !== filter.form) && JSON.stringify(inputs[0]) === '{"q":"a"}';
filter.other += 1;
filter.form = { q: 'b' };
await flush();
const unchanged = { asked: [...asked] };

// A call is out when the component goes.
holdAnswers = true;
filter.form.q = 'c';
await flush();
const listeningBefore = listening;
books.app.unmount();
const listeningAfter = listening;
const drawsBefore = draws;
waiting.splice(0).forEach(go => go());
await flush();
// And outside a component: the scope takes the listening with it.
const scope = effectScope();
scope.run(() => useQuery('books.list', { q: 'd' }, counted));
scope.stop();
const unmounted = { listeningBefore, listeningAfter, drawsAfter: draws - drawsBefore, scope: listening };

// useName, over a layer whose owner joins when asked for.
let ready = false;
let needed = 0;
let listeners = 0;
const tellers = new Set<() => void>();
const hear = (tell: () => void): (() => void) => {
  tellers.add(tell);
  listeners += 1;
  return () => {
    tellers.delete(tell);
    listeners -= 1;
  };
};
const named: Layer = {
  ...counted,
  state: { subscribe: hear },
  onReport: hear,
  ask: () => (ready ? { status: 'ready', value: 1 } : { status: 'pending', owner: 'cart' }),
  async need() {
    needed += 1;
    ready = true;
    tellers.forEach(tell => tell());
    return { status: 'ready', value: 1 };
  },
};
const seen: string[] = [];
let neededBeforeMount = -1;
const Cart = defineComponent({
  setup() {
    const answer = useName('cart.items');
    neededBeforeMount = needed;
    return () => {
      seen.push(answer.value.status);
      return h('p', answer.value.status);
    };
  },
});
const cart = mount(Cart, named);
await flush();
cart.app.unmount();

layer.close();
console.log(JSON.stringify({ first, changed, unchanged, copied, unmounted, named: { neededBeforeMount, seen, needed, afterUnmount: listeners }, errors }));
process.exit(0);
