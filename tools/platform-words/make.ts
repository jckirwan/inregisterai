/**
 * Writes `packages/generate/src/platform-words.json`, the fixed list of the words the platform writes beside numbers and
 * dates (record 0190). `generate` reads the list and never asks the machine it runs on, so every machine writes the same
 * file. The words are gathered from Node's `Intl` and from Chromium's, since a browser that draws may spell a few its
 * own way. Run it by hand, and read what changed: `bun tools/platform-words/make.ts`.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '../browser/playwright.ts';
import { LANGUAGES } from './languages.ts';
import { wordsOf } from './words.js';

interface Words {
  readonly base: readonly string[];
  readonly per: readonly string[];
  readonly units: Readonly<Record<string, readonly string[]>>;
}
const ROOT = join(import.meta.dir, '..', '..');
const source = await Bun.file(join(import.meta.dir, 'words.js')).text();

const node = (tags: readonly string[]): Words => {
  const ran = Bun.spawnSync(['node', '--input-type=module', '-e', `${source}\nprocess.stdout.write(JSON.stringify(wordsOf(${JSON.stringify(tags)})))`], { stdout: 'pipe', stderr: 'pipe', maxBuffer: 1 << 28 });
  if (!ran.success) throw new Error(ran.stderr.toString());
  return JSON.parse(ran.stdout.toString()) as Words;
};

const joined = (...lists: readonly (readonly string[] | undefined)[]): string => [...new Set(lists.flatMap(list => list ?? []))].sort().join(' ');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: `${source.replace('export function', 'function')}\nwindow.wordsOf = wordsOf;` });
  const out: Record<string, { base: string; per: string; units: Record<string, string> }> = {};
  for (const [language, regions] of Object.entries(LANGUAGES)) {
    const tags = [language, ...regions];
    const [one, two] = [node(tags), (await page.evaluate(given => (globalThis as unknown as { wordsOf: typeof wordsOf }).wordsOf(given), tags)) as Words];
    const units = [...new Set([...Object.keys(one.units), ...Object.keys(two.units)])].sort();
    out[language] = { base: joined(one.base, two.base), per: joined(one.per, two.per), units: Object.fromEntries(units.map(unit => [unit, joined(one.units[unit], two.units[unit])])) };
  }
  // A line for each language, so a change reads as one.
  const lines = Object.entries(out).map(([language, words]) => `${JSON.stringify(language)}: ${JSON.stringify(words)}`);
  writeFileSync(join(ROOT, 'packages', 'generate', 'src', 'platform-words.json'), `{\n${lines.join(',\n')}\n}\n`);
} finally {
  await browser.close();
}
