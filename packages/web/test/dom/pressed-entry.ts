/** The page `pressed.test.ts` loads in Chromium: a star and a thumbs-down, written as record 0083 writes them, pressed and not. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/index.ts';

registerOwnBlocks();
defineBlocks();

const STAR = { icon: 'star', mark: 'filled', wash: 'clear', outline: 'none', icontone: 'muted', pressedtone: 'data-3', iconsize: 'small', tap: 'compact', iconalone: 'true' };
const DOWN = { icon: 'thumbs-down', mark: 'filled', wash: 'clear', outline: 'none', icontone: 'muted', pressedwash: 'muted', iconsize: 'tiny', tap: 'compact', iconalone: 'true' };
// The case first reported: a filled symbol with a clear wash and nothing else.
const PLAIN = { icon: 'star', mark: 'filled', wash: 'clear', outline: 'none', iconalone: 'true', density: 'compact' };

for (const [name, settings] of Object.entries({ star: STAR, down: DOWN, plain: PLAIN })) {
  for (const pressed of ['false', 'true']) {
    const block = document.createElement('ir-toggle-button');
    for (const [setting, value] of Object.entries({ label: name, pressed, ...settings })) block.setAttribute(setting, value);
    block.id = `${name}-${pressed}`;
    const room = document.createElement('p');
    room.append(block);
    document.body.append(room);
  }
}
document.body.dataset.ready = 'true';
