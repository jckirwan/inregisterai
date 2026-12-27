import { FILE_NAME_WORDS, isFileName, isPage } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { problemList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';

/**
 * Names that become the names of files, and cards that name code.
 *
 * IR190 a card, a call, a page's content key, a brand or a language has a name that no file can have. The name of a behaviour is
 *       held by its own rule, and that of an owner is the name of its file. A warning: the door refuses a new one (IR913), and a
 *       registry that already holds one must not hold saved work back at its next start because of it
 * IR191 a card that is not coded has `targets`, which nothing reads (a warning)
 */
export function checkFileNames(definition: Definition): Problem[] {
  const out = problemList();
  const hold = (what: string, name: unknown, where: string): void => {
    if (!isFileName(name)) out.push(warning('IR190', `${what} ${JSON.stringify(typeof name === 'string' ? name.slice(0, 80) : name)} cannot be the name of a file, and files are named after it.`, where, FILE_NAME_WORDS));
  };
  for (const card of allCards(definition)) {
    if (definition.locked.includes(card.name)) continue;
    hold('The card name', card.name, card.file);
    if (isPage(card) && typeof card.content?.key === 'string') hold('The content key', card.content.key, `${card.file}: content.key`);
    if (card.kind !== 'coded' && (card as { targets?: unknown }).targets !== undefined) {
      out.push(warning('IR191', `"${card.name}" has "targets", and only a coded atom or a behaviour names code. Nothing reads it.`, `${card.file}: targets`, 'Take "targets" out of the card.'));
    }
  }
  for (const set of Object.values(definition.variants ?? {})) hold('The variant set name', set.name, set.file);
  for (const provider of Object.values(definition.providers ?? {})) hold('The provider name', provider.name, provider.file);
  for (const name of Object.keys(definition.contract.calls)) hold('The call name', name, `contract/calls.json: ${name.slice(0, 80)}`);
  for (const brand of definition.manifest.brands) hold('The brand', brand, 'inregister.json: brands');
  for (const language of definition.manifest.languages) hold('The language', language, 'inregister.json: languages');
  return out;
}
