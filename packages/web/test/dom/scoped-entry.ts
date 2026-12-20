/** The shape of the release's web/server.js, read from source: the server document opens first and closes last. */
import '../../src/server/scope-open.ts';
import * as registered from '../../../../generated/web/registered.ts';
export { renderPageToHtml } from '../../src/server/render-html.ts';
export { withServerDom } from '../../src/server/scope.ts';
export { withIds, nextId } from '../../src/blocks/ids.ts';
import '../../src/server/scope-close.ts';

export const registerOwnBlocks = (): void => (registered as { registerOwnBlocks: () => void }).registerOwnBlocks();
