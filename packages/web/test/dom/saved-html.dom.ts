/**
 * What the drawer writes for every composition offered to an editor, held to the list `generate` writes (0170). Run in its own process by
 * `saved-html.test.ts`. Prints one JSON line with what was refused.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';
import type { WebDefinition } from '../../src/definition.ts';
import { savedHtmlProblem } from '../../src/saved-html.ts';
import type { SavedHtml, SavedHtmlRules } from '../../src/saved-html.ts';
import { filled } from '../../../generate/test/form-values.ts';
import type { Field } from '../../../generate/test/form-values.ts';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderBlockToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { wordpressFiles } = await import('../../../generate/src/wordpress.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const files = new Map([...generate(sample), ...wordpressFiles(sample)].map(file => [file.path, String(file.content)]));
const read = <T>(path: string): T => JSON.parse(files.get(path) ?? 'null') as T;
const definition = read<WebDefinition>('web/definition.json');
const lists = read<{ blocks: string[] }>('wordpress/blocks.json');
const rules = read<SavedHtmlRules>('wordpress/saved-html.json');

console.error = () => undefined;
console.warn = () => undefined;
const refused: string[] = [];
let passed = 0;
for (const block of lists.blocks) {
  const form = read<{ props: Field[]; text: Field[]; slots: { name: string }[] }>(`wordpress/blocks/${block}/form.json`);
  for (const language of sample.manifest.languages) {
    const words = read<SavedHtml['words']>(`wordpress/words/${language}.json`);
    for (const all of [false, true]) {
      const slots = all ? Object.fromEntries(form.slots.map(({ name }) => [name, [{ place: `words-${name.toLowerCase()}` }]])) : {};
      const values = { id: 'post-1', block, props: filled(lists, form.props, all), text: filled(lists, form.text, all) as Record<string, string>, slots };
      const why = savedHtmlProblem({ html: renderBlockToHtml({ definition, ...values, language }), block: values, language, rules, words });
      if (why === undefined) passed += 1;
      else refused.push(`${block} (${language}, ${all ? 'everything' : 'the least'}) ${why}`);
    }
  }
}
console.log(JSON.stringify({ blocks: lists.blocks.length, languages: sample.manifest.languages.length, passed, refused }));
