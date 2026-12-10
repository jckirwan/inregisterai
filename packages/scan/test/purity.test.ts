import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Only the presets and the command line may know about InRegisterAi. The rest of the scanner works on any codebase. */
const SRC = join(import.meta.dir, '..', 'src');
const BANNED = ['@inregister', 'generated/', 'inregister.json', 'contract/calls.json', 'Written out by InRegisterAi', 'ir-page', 'renderPage', 'InRegister'];

function filesUnder(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? filesUnder(join(folder, entry.name)) : [join(folder, entry.name)],
  );
}

describe('purity', () => {
  test('only presets and cli know InRegisterAi', () => {
    const offenders: string[] = [];
    for (const file of filesUnder(SRC)) {
      const name = relative(SRC, file).split('\\').join('/');
      if (name.startsWith('presets/') || name === 'cli.ts') continue;
      const source = readFileSync(file, 'utf8');
      for (const word of BANNED) if (source.includes(word)) offenders.push(`${name}: ${word}`);
    }
    expect(offenders).toEqual([]);
  });
});
