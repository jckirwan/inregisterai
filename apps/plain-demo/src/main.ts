import './app.css';
import { clickedRoute, createContractLayer, defineBlocks, definePage, definition, findPage, IrPage, routeOf, stateAt } from '@inregister/web';
import { createClient } from '../../../generated/contract/client.ts';

/**
 * The one small script a server-sent page needs.
 *
 * It registers the blocks, makes the contract layer, and ties the bar's switches to
 * `data-brand`, `lang` and the page's width. Brand and language ride in the address, as a server would read them.
 */

const SAVED_STATE = 'inregister.state';

function need<T extends Element>(selector: string, kind: new () => T): T {
  const found = document.querySelector(selector);
  if (!(found instanceof kind)) throw new Error(`The page has no ${selector}.`);
  return found;
}

defineBlocks();
definePage();

const { manifest, contract } = definition;
const layer = createContractLayer({
  client: createClient({ baseUrl: '' }),
  state: contract.state,
  actions: contract.actions,
  calls: contract.calls,
});

const stage = need('#stage', HTMLElement);
const page = need('ir-page', IrPage);
const brandSwitch = need('#brand', HTMLSelectElement);
const languageSwitch = need('#language', HTMLSelectElement);
const widthSwitch = need('#width', HTMLInputElement);
const widthShown = need('#width-shown', HTMLOutputElement);
const chosenPlan = need('#chosen-plan', HTMLOutputElement);
const lastAction = need('#last-action', HTMLOutputElement);

// Shared state outlives a move to another page, because each page is a fresh document here.
const saved = sessionStorage.getItem(SAVED_STATE);
if (saved !== null) layer.state.set({ ...layer.state.get(), ...(JSON.parse(saved) as Readonly<Record<string, unknown>>) });

function showState(): void {
  const plan = stateAt(layer.state.get(), 'session.chosenPlan');
  chosenPlan.textContent = typeof plan === 'string' && plan !== '' ? plan : 'none yet';
}

layer.state.subscribe(state => {
  sessionStorage.setItem(SAVED_STATE, JSON.stringify(state));
  showState();
});
layer.onOutcome(outcome => {
  lastAction.textContent = `${outcome.action}: ${outcome.status}`;
});
showState();

const address = new URLSearchParams(location.search);
const pick = (options: readonly string[], value: string | null, fallback: string): string => (value !== null && options.includes(value) ? value : fallback);
brandSwitch.value = pick(manifest.brands, address.get('brand'), manifest.defaultBrand);
languageSwitch.value = pick(manifest.languages, address.get('lang'), manifest.defaultLanguage);

function apply(): void {
  // Switching brand sets one attribute. Switching language sets one attribute.
  stage.dataset.brand = brandSwitch.value;
  page.setAttribute('lang', languageSwitch.value);
  history.replaceState(null, '', `${location.pathname}?brand=${brandSwitch.value}&lang=${languageSwitch.value}`);
}

function applyWidth(): void {
  page.style.inlineSize = `${widthSwitch.value}px`;
  widthShown.textContent = `${widthSwitch.value}px`;
}

brandSwitch.addEventListener('change', apply);
languageSwitch.addEventListener('change', apply);
widthSwitch.addEventListener('input', applyWidth);
apply();
applyWidth();

/*
 * Moving between pages.
 *
 * The links are real links drawn by the system, and every page has its own HTML file, so a normal load always works.
 * A plain press on a link to another page of this site is quicker: the page element is given the new route and the
 * address is changed with the browser's own history. Brand and language stay in the address.
 */
function show(route: string): void {
  page.setAttribute('route', route);
}

document.addEventListener('click', event => {
  const route = clickedRoute(definition, event);
  if (route === undefined) return;
  event.preventDefault();
  if (route === page.getAttribute('route')) return;
  history.pushState(null, '', `${route}${location.search}`);
  show(route);
  scrollTo(0, 0);
});

// Back and Forward: show the page the address now names.
addEventListener('popstate', () => {
  const route = routeOf(location.pathname);
  show(findPage(definition, { route }) === undefined ? '/' : route);
});

page.contract = layer;
