/** Draws what `as-drawn-page.ts` holds on the "server", for `as-drawn.test.ts`. Writes it as JSON to the file it is given. */
import '../../src/server/dom.ts';

const { drawAll } = await import('./as-drawn-page.ts');
await Bun.write(process.argv[2] ?? '', JSON.stringify(drawAll()));
