/**
 * What runs in the worker of `createBlockDrawer` (0170): the same drawer as in Node, on the same server document. It is told a definition,
 * then draws one block for each ask and answers with its HTML. It asks nobody for anything.
 */
import type { PieceIndex } from '@inregister/definition/pieces';
import type { DrawAnswer, DrawAsk } from '../block-drawer.ts';
import type { WebDefinition } from '../definition.ts';
import { ownValue } from '../own.ts';
import { RELEASE_VERSION } from '../release.ts';
import { blockProblems, piecesOfBlock } from '../render/block-page.ts';
import { tooMuch } from '../render/block-size.ts';
import type { GivenBlock } from '../render/block-page.ts';
import { valuesHash } from '../values-hash.ts';
import { renderToHtml } from './render-html.ts';

/** The most settings one refusal names. */
const NAMED_PROBLEMS = 5;
/** The most HTML one block may come to, in bytes. The check of saved HTML takes no more. */
const MOST_HTML = 1024 * 1024;

/** What a worker has that a drawing never uses, and that could carry a post's words away. */
const WAYS_OUT = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'BroadcastChannel', 'importScripts', 'indexedDB', 'caches', 'Worker', 'SharedWorker', 'RTCPeerConnection'];

interface WorkerScope {
  onmessage: ((event: { readonly data: DrawAsk }) => void) | null;
  postMessage(answer: DrawAnswer): void;
}

/** What a block is drawn from, with the hashes the definition's own index has. */
function piecesWithHashes(definition: WebDefinition, block: GivenBlock, language: string): Record<string, string> {
  const { index } = definition as { readonly index?: PieceIndex };
  return Object.fromEntries(piecesOfBlock(definition, block, language).map(name => [name, ownValue(index?.pieces, name) ?? '']));
}

function answer(definition: WebDefinition | undefined, { id, values }: Extract<DrawAsk, { id: number }>): DrawAnswer {
  try {
    if (definition === undefined) throw new Error('The block drawer was given no definition.');
    const { pageAddress, language = definition.manifest.defaultLanguage, region, ...block } = values;
    const { id: _id, ...given } = block;
    // The person whose browser this is may be drawing what another wrote, so the size is held before anything reads the values.
    const more = tooMuch([given.props, given.text, given.slots]);
    if (more !== undefined) throw new Error(more);
    const wrong = blockProblems(definition, given);
    if (wrong.length > 0) throw new Error(`The block does not fit its card: ${wrong.slice(0, NAMED_PROBLEMS).map(({ at, problem }) => `${at === '' ? 'it' : at} ${problem}`).join(', ')}.`);
    const settings = { language, ...(region === undefined ? {} : { region }) };
    const html = renderToHtml({ definition, ...block, ...settings, ...(pageAddress === undefined ? {} : { pageAddress }) }, MOST_HTML);
    if (new TextEncoder().encode(html).length > MOST_HTML) throw new Error('The page is too large.');
    return { id, drawn: { html, hash: valuesHash({ ...block, ...settings }), pieces: piecesWithHashes(definition, given, language), release: RELEASE_VERSION } };
  } catch (problem) {
    return { id, error: problem instanceof Error ? problem.message : String(problem) };
  }
}

/** Answers every ask of the page that made the worker. */
export function serveBlocks(scope: WorkerScope = globalThis as unknown as WorkerScope): void {
  for (const name of WAYS_OUT) if (name in scope) Object.defineProperty(scope, name, { value: undefined, configurable: false, writable: false });
  let definition: WebDefinition | undefined;
  scope.onmessage = ({ data }) => {
    if ('definition' in data) definition = data.definition;
    else scope.postMessage(answer(definition, data));
  };
}
