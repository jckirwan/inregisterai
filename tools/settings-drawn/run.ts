/** `bun tools/settings-drawn/run.ts [atom] [setting]`: the settings that change nothing, for one atom or all of them. */
import { ATOMS, deadSettings, opened } from './draw.ts';

const [atom, setting] = process.argv.slice(2);
const open = await opened();
try {
  const atoms = atom === undefined ? ATOMS : ATOMS.filter(card => atom.split(',').includes(card.name));
  for (const card of atoms) {
    const started = Date.now();
    try {
      const dead = await deadSettings(open, [card], setting);
      console.log(`${card.name} (${((Date.now() - started) / 1000).toFixed(1)}s): ${dead.map(one => one.setting).join(' ') || 'all change something'}`);
    } catch (failed) {
      console.log(`${card.name}: FAILED ${String(failed).slice(0, 600)}`);
    }
  }
} finally {
  await open.close();
}
