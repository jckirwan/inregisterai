/** Draws a block given long words made to look like the tags of a page, for `as-drawn.test.ts`. Says how much longer it took than plain ones. */
import '../../src/server/dom.ts';

const { definition } = await import('./as-drawn-page.ts');
const { renderBlockToHtml } = await import('../../src/server/render-html.ts');

const draw = (said: string): { readonly ms: number; readonly html: string } => {
  const start = performance.now();
  const html = renderBlockToHtml({ definition, id: 'long', block: 'test-parted', props: { said } });
  return { ms: performance.now() - start, html };
};
const hostile = '<a b="c" d=" <a b='.repeat(10_000);
draw('short');
const plain = draw('x'.repeat(hostile.length));
const drawn = draw(hostile);
console.log(JSON.stringify({ ms: drawn.ms - plain.ms, whole: drawn.html.includes(`text="${'&lt;a b=&quot;c&quot; d=&quot; &lt;a b='.repeat(10_000)}"`) }));
