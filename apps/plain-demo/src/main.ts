import './app.css';
import { clickedRoute, createContractLayer, defineBlocks, definePage, definition, findPage, IrPage, routeOf, stateAt } from '@inregister/web';
import { createClient } from '../../../generated/contract/client.ts';
import { chunks, modules } from '../../../generated/web/owners.ts';

/**
 * The one small script a server-sent page needs.
 *
 * It registers the blocks, makes the contract layer, and ties the bar's switches to
 * `data-brand`, `lang` and the page's width. Brand and language ride in the address, as a server would read them.
 */

function need<T extends Element>(selector: string, kind: new () => T): T {
  const found = document.querySelector(selector);
  if (!(found instanceof kind)) throw new Error(`The page has no ${selector}.`);
  return found;
}

defineBlocks();
definePage();

const { manifest, contract, plan } = definition;
const layer = createContractLayer({
  client: createClient({ baseUrl: '' }),
  state: contract.state,
  actions: contract.actions,
  calls: contract.calls,
  constraints: contract.constraints ?? {},
  // Owners of state activate just in time. A page lists what it activates, and the layer does the rest.
  ...(plan === undefined ? {} : { plan }),
  modules,
  chunks,
});

const stage = need('#stage', HTMLElement);
const page = need('ir-page', IrPage);
const pageBox = need('#page-box', HTMLDivElement);
const brandSwitch = need('#brand', HTMLSelectElement);
const languageSwitch = need('#language', HTMLSelectElement);
const widthSwitch = need('#width', HTMLInputElement);
const widthShown = need('#width-shown', HTMLOutputElement);
const chosenPlan = need('#chosen-plan', HTMLOutputElement);
const lastAction = need('#last-action', HTMLOutputElement);

// Shared state outlives a move to another page, because each page is a fresh document here. The layer keeps it as
// each slice's `keep` in contract/state.json says, and checks what it reads back against the slice's shape.

function showState(): void {
  const plan = stateAt(layer.state.get(), 'session.chosenPlan');
  chosenPlan.textContent = typeof plan === 'string' && plan !== '' ? plan : 'none yet';
}

layer.state.subscribe(() => {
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
  // Only the demo's own names are written: a page may keep fields of its own in the address.
  const query = new URLSearchParams(location.search);
  query.set('brand', brandSwitch.value);
  query.set('lang', languageSwitch.value);
  history.replaceState(history.state, '', `${location.pathname}?${query}`);
}

function applyWidth(): void {
  pageBox.style.inlineSize = `${widthSwitch.value}px`;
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
  // Brand and language go with the person. What another page kept in its address stays with that page.
  const query = new URLSearchParams({ brand: brandSwitch.value, lang: languageSwitch.value });
  history.pushState(null, '', `${route}?${query}`);
  show(route);
  scrollTo(0, 0);
});

// Back and Forward: show the page the address now names.
addEventListener('popstate', () => {
  const route = routeOf(location.pathname);
  show(findPage(definition, { route }) === undefined ? '/' : route);
});

page.contract = layer;
