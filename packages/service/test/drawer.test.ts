import { afterAll, afterEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DrawTooLong, PageDrawer } from '../src/drawer.ts';
import type { PageDrawerSettings } from '../src/drawer.ts';

/** One process draws a project's pages, one after another. A page that never ends must hold up neither it nor the machine. */

setDefaultTimeout(30_000);

const folder = mkdtempSync(join(tmpdir(), 'inregister-drawer-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
const drawers: PageDrawer[] = [];
afterEach(() => {
  for (const drawer of drawers.splice(0)) drawer.close();
});

/** A drawing process that writes down when each one starts, and does what `page` says. */
function stand(name: string, settings: PageDrawerSettings = {}): { drawer: PageDrawer; starts: () => number[] } {
  const [file, log] = [join(folder, `${name}.ts`), join(folder, `${name}.txt`)];
  writeFileSync(log, '');
  writeFileSync(
    file,
    `import { appendFileSync } from 'node:fs';
import { serveDrawing } from ${JSON.stringify(join(import.meta.dir, '..', 'src', 'draw-loop.ts'))};
appendFileSync(${JSON.stringify(log)}, Date.now() + '\\n');
serveDrawing(({ page }) => {
  if (page === 'loop') for (;;) {}
  if (page === 'die') process.exit(3);
  if (page === 'slow') for (const end = Date.now() + 150; Date.now() < end; ) {}
  return 'drawn ' + page;
});`,
  );
  const drawer = new PageDrawer(file, [], { timeout: 400, ...settings });
  drawers.push(drawer);
  return { drawer, starts: () => readFileSync(log, 'utf8').trim().split('\n').filter(line => line !== '').map(Number) };
}

const alive = (pid: number | undefined): boolean => {
  try {
    return pid !== undefined && process.kill(pid, 0);
  } catch {
    return false;
  }
};

describe('a page that takes too long', () => {
  test('is given up on, its process is ended, and the next page is drawn in a new one', async () => {
    const { drawer } = stand('late');
    expect(await drawer.draw({ page: 'a' })).toBe('drawn a');
    const first = drawer.pid;
    await expect(drawer.draw({ page: 'loop' })).rejects.toBeInstanceOf(DrawTooLong);
    await Bun.sleep(200);
    expect(alive(first)).toBe(false);
    expect(await drawer.draw({ page: 'b' })).toBe('drawn b');
    expect(drawer.pid).not.toBe(first);
  });

  test('costs the pages waiting behind it nothing but time', async () => {
    const { drawer, starts } = stand('behind');
    const asked = await Promise.allSettled(['a', 'loop', 'b', 'c'].map(page => drawer.draw({ page })));
    expect(asked.map(one => (one.status === 'fulfilled' ? one.value : one.reason instanceof DrawTooLong))).toEqual(['drawn a', true, 'drawn b', 'drawn c']);
    expect(starts()).toHaveLength(2);
  });

  test('is counted from when it is drawn, so many pages at once do not end a process that is well', async () => {
    const { drawer, starts } = stand('many');
    const asked = await Promise.all(Array.from({ length: 6 }, () => drawer.draw({ page: 'slow' })));
    expect(new Set(asked)).toEqual(new Set(['drawn slow']));
    expect(starts()).toHaveLength(1);
  });

  test('again and again brings a longer pause before each new process, until a page is drawn', async () => {
    const { drawer, starts } = stand('again');
    for (let time = 0; time < 4; time += 1) await expect(drawer.draw({ page: 'loop' })).rejects.toBeInstanceOf(DrawTooLong);
    const [one = 0, two = 0, three = 0, four = 0] = starts();
    // The time to draw is in each gap: 0.4 seconds. The first new process starts at once, the next after 1 second, and the next after 2.
    expect(two - one).toBeLessThan(1_300);
    expect(three - two).toBeGreaterThan(1_350);
    expect(four - three).toBeGreaterThan(2_350);
    expect(await drawer.draw({ page: 'a' })).toBe('drawn a');
    await expect(drawer.draw({ page: 'loop' })).rejects.toBeInstanceOf(DrawTooLong);
    const from = Date.now();
    expect(await drawer.draw({ page: 'b' })).toBe('drawn b');
    expect(Date.now() - from).toBeLessThan(1_000);
  });
});

describe('a page that waits', () => {
  test('waits only so long: then it is told so', async () => {
    const { drawer } = stand('queue', { longestWait: 600 });
    const asked = await Promise.allSettled(['loop', 'loop', 'a'].map(page => drawer.draw({ page })));
    expect(asked[2]).toMatchObject({ status: 'rejected' });
    expect((asked[2] as PromiseRejectedResult).reason.message).toBe('The page waited too long for the pages asked for before it. Ask for it again.');
  });

  test('is drawn when the page before it ends the process', async () => {
    const { drawer } = stand('died');
    const asked = await Promise.allSettled(['die', 'a'].map(page => drawer.draw({ page })));
    expect(asked.map(one => (one.status === 'fulfilled' ? one.value : (one.reason as Error).message))).toEqual(['The drawing process stopped with code 3.', 'drawn a']);
  });

  test('is told at once when the drawer closes, or when no process can start', async () => {
    const { drawer } = stand('closed');
    const asked = Promise.allSettled(['loop', 'a'].map(page => drawer.draw({ page })));
    await Bun.sleep(150);
    drawer.close();
    expect((await asked).map(one => one.status)).toEqual(['rejected', 'rejected']);
    const none = new PageDrawer(join(folder, 'nothing-here.ts'), [], { silent: true });
    drawers.push(none);
    expect((await Promise.allSettled([none.draw({}), none.draw({})])).map(one => one.status)).toEqual(['rejected', 'rejected']);
  });
});
