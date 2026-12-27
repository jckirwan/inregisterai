/** A parent that makes room by a child's margin keeps that child: an atom's reset takes the margin off the atom. */
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { readMatches } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function swap(source: string) {
  const project = mkdtempSync(join(tmpdir(), 'swap margin '));
  made.push(project);
  const file = join(project, 'src/App.tsx');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, source);
  const plan = planSwaps(project, readMatches(join(ROOT, 'recipes')), {});
  return { changes: plan.changes, reasons: plan.leftUses.map(one => one.reason) };
}

const mui = (inside: string): string => `import { Button, CardActions, DialogActions, Stack } from '@mui/material';\nexport const A = () => ${inside};\n`;
const shadcn = (inside: string): string => `import { Button } from '@/components/ui/button';\nexport const A = () => ${inside};\n`;

describe('a swap keeps the room a parent makes by margin (#375)', () => {
  test.each([
    mui('<Stack spacing={2}><Button variant="contained">Go</Button></Stack>'),
    mui('<CardActions><Button variant="contained">Go</Button></CardActions>'),
    mui('<DialogActions><Button variant="contained">Go</Button></DialogActions>'),
    shadcn('<div className="space-y-4"><Button>Go</Button></div>'),
    shadcn('<div className="flex sm:space-x-2"><Button>Go</Button></div>'),
    shadcn('<div className="divide-y"><Button>Go</Button></div>'),
  ])('%s is left alone, with the reason', source => {
    const { changes, reasons } = swap(source);
    expect(changes).toEqual([]);
    expect(reasons.join(' ')).toContain('makes room with a margin');
  });

  test.each([
    mui('<Stack><Button variant="contained">Go</Button></Stack>'),
    mui('<Stack spacing={2} useFlexGap><Button variant="contained">Go</Button></Stack>'),
    mui('<CardActions disableSpacing><Button variant="contained">Go</Button></CardActions>'),
    shadcn('<div className="flex gap-2"><Button>Go</Button></div>'),
  ])('%s still moves', source => {
    expect(swap(source).changes).toHaveLength(1);
  });
});
