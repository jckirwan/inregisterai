/** The page `schedule-drawn.test.ts` loads in Chromium. Each case is a small page, named in the address, drawn as a site draws it. */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import '../../src/blocks/plot-looks-now.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';
import { drawPage } from '../../src/render/render-page.ts';

defineBlocks();

declare const CASES: Record<string, { readonly composition: readonly unknown[]; readonly cards?: readonly { readonly name: string }[] }>;
const written = CASES[new URLSearchParams(location.search).get('case') ?? '']!;

const problems: string[] = [];
const entries: Record<string, unknown> = { ...bundle.entries };
// A page holds no local values, so a case with some has a card of its own.
for (const card of written.cards ?? []) entries[card.name] = expandCardComposition(card as never, entries as never, problems);
entries['t-page'] = expandCardComposition({ name: 't-page', level: 'page', kind: 'composition', route: '/t', purpose: 'Test page.', frame: 'plain', composition: written.composition } as never, entries as never, problems);
// The page drawer takes the direction from the language, so a page read the other way says its language is.
const rtl = new URLSearchParams(location.search).get('dir') === 'rtl';
const definition = { ...bundle, entries, ...(rtl ? { manifest: { ...bundle.manifest, rightToLeft: ['en'] } } : {}) };
useDefinition(definition as never);

const said: unknown[] = [];
Reflect.set(window, 'problems', problems);
Reflect.set(window, 'said', said);
for (const name of ['move', 'make', 'open', 'day', 'save', 'remove', 'title', 'allday', 'start', 'end']) document.addEventListener(name, event => said.push([name, (event as CustomEvent).detail]), true);

const target = document.createElement('main');
document.body.append(target);
drawPage(target, { definition: definition as never, page: 't-page' });
document.body.dataset.ready = 'true';
