/**
 * What each atom takes, for a tool or a test that draws an atom in each of its settings. The definition a page is given does not
 * say it (0143). Read where the code is bundled, by a macro (`with { type: 'macro' }`), so a test page in a browser has it too.
 */
import { join } from 'node:path';
import { loadDefinition } from '../../packages/definition/src/index.ts';

export const atomShapes = (): Record<string, object | undefined> =>
  Object.fromEntries(Object.values(loadDefinition(join(import.meta.dir, '..', '..', 'definition')).entries).filter(card => card.kind === 'coded').map(card => [card.name, card.props]));
