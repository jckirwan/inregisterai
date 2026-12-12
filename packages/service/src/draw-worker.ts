/**
 * The drawing process, as the product's own source runs it. A release builds its own from the same loop.
 * The first argument is the generated list of registrations to load: the product's blocks and a company's own.
 */
import '../../web/src/server/dom.ts';
import { serveDrawing } from './draw-loop.ts';

const registrations = process.argv[2];
if (registrations !== undefined && registrations !== '') ((await import(registrations)) as { registerOwnBlocks?: () => void }).registerOwnBlocks?.();
const { renderPageToHtml } = await import('../../web/src/server/render-html.ts');
serveDrawing(options => renderPageToHtml(options));
