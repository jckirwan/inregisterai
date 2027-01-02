import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { iconsUsed, type CompositionNode, type IconSet } from '@inregister/definition';
import { SAMPLE, addComposite, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function iconNode(name: unknown): CompositionNode {
  return { use: 'icon', props: { name } };
}

/** The sample with a new icon set, a copy of Material changed by the test. */
function withSet(name: string, change: (set: Mutable<IconSet>) => void) {
  // The asset is added for the rule under test and nothing uses it, so the unused warnings (IR830, IR831) are left out.
  return checkWith(d => {
    const set = structuredClone(SAMPLE.iconSets.material) as Mutable<IconSet>;
    set.name = name;
    set.file = `assets/${name}.json`;
    change(set);
    d.iconSets[name] = set;
  }).filter(problem => problem.code !== 'IR830' && problem.code !== 'IR831');
}

describe('assets', () => {
  test('the sample raises nothing, and the base set passes IR801', () => {
    expect(checkWith(() => {})).toEqual([]);
    expect(Object.keys(SAMPLE.iconSets.lucide?.icons ?? {}).length).toBeGreaterThan(2000);
  });

  test('a malformed set does not switch off the rules for the other sets', () => {
    // One set with no icons is already in the definition; a second set carries a script. Both must be reported,
    // or the door, which takes any change that adds no new problem, would let the script in.
    const problems = checkWith(d => {
      const broken = structuredClone(SAMPLE.iconSets.material) as Mutable<IconSet>;
      broken.name = 'broken';
      broken.file = 'assets/broken.json';
      delete (broken as { icons?: unknown }).icons;
      d.iconSets['broken'] = broken;
      const shady = structuredClone(SAMPLE.iconSets.material) as Mutable<IconSet>;
      shady.name = 'shady';
      shady.file = 'assets/shady.json';
      shady.icons.close = [['script', {}]];
      d.iconSets['shady'] = shady;
    });
    expect(codes(problems)).toContain('IR809');
    expect(codes(problems)).toContain('IR801');
  });

  test('a two-tone icon passes: a faint part beside a part at full strength (0109)', () => {
    const problems = withSet('duo', set => {
      set.icons.close = [['path', { d: 'M3 3h18v18H3z', opacity: '0.2' }], ['path', { d: 'M6 6l12 12' }]];
      set.icons.check = [['circle', { cx: '12', cy: '12', r: '9', opacity: '.4' }], ['path', { d: 'M6 12l4 4', opacity: '1' }]];
    });
    expect(problems).toEqual([]);
  });

  test('IR801: a part fainter than 0.2, a strength that is not a number, and an icon with no part at full strength', () => {
    for (const [nodes, said] of [
      [[['path', { d: 'M3 3h18', opacity: '0.1' }], ['path', { d: 'M3 6h18' }]], '"0.1"'],
      [[['path', { d: 'M3 3h18', opacity: '50%' }], ['path', { d: 'M3 6h18' }]], '"50%"'],
      [[['path', { d: 'M3 3h18', opacity: '0.5' }]], 'full strength'],
      // A group holds nothing here, so it cannot be the part at full strength.
      [[['g', {}], ['path', { d: 'M3 3h18', opacity: '0.9' }]], 'full strength'],
    ] as const) {
      const problems = withSet('duo', set => {
        set.icons.close = nodes as unknown as Mutable<IconSet>['icons'][string];
      });
      expect(codes(problems), said).toEqual(['IR801']);
      expect(problems[0]?.message).toContain(said);
    }
  });

  test('IR801 refuses a script element', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['script', {}]];
    });
    expect(codes(problems)).toEqual(['IR801']);
    expect(problems[0]?.where).toBe('assets/shady.json: icons.close');
    expect(problems[0]?.message).toContain('"script"');
  });

  test('IR801 refuses an event attribute', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'M0 0', onload: 'x' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR801 refuses url in a value', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'url(#x)' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR801 refuses a value with a character outside the list', () => {
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'M0 0;<' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR801 allows fill only as currentColor', () => {
    expect(
      withSet('fine', set => {
        set.icons.close = [['path', { d: 'M0 0', fill: 'currentColor' }]];
      }),
    ).toEqual([]);
    const problems = withSet('shady', set => {
      set.icons.close = [['path', { d: 'M0 0', fill: 'red' }]];
    });
    expect(codes(problems)).toEqual(['IR801']);
  });

  test('IR808 refuses a set name that is not lowercase letters, digits and hyphens', () => {
    for (const name of ['Bad Name', 'a_b', '-x', 'x-', 'a--b', '', 'a.b']) {
      const problems = checkWith(d => {
        const set = structuredClone(SAMPLE.iconSets.material) as Mutable<IconSet>;
        set.name = name;
        set.file = 'assets/x.json';
        d.iconSets[name === '' ? 'blank' : name] = set;
      });
      expect(codes(problems)).toContain('IR808');
    }
    expect(withSet('good-name-2', () => {})).toEqual([]);
  });

  test('IR808 refuses a set larger than 2 MB', () => {
    const problems = withSet('huge', set => {
      set.icons.pad = [['path', { d: '0'.repeat(2 * 1024 * 1024) }]];
    });
    expect(codes(problems)).toContain('IR808');
    expect(problems.find(p => p.code === 'IR808')?.message).toContain('2 MB');
  });

  test('IR809 gives a problem, not a crash, for a set with no icons', () => {
    const problems = withSet('hollow', set => {
      delete (set as Record<string, unknown>).icons;
    });
    expect(codes(problems)).toEqual(['IR809']);
    expect(problems[0]?.message).toContain('"icons"');
  });

  test('IR809 refuses each wrong part of the shape', () => {
    const cases: Record<string, (set: Record<string, unknown>) => void> = {
      '"kind"': set => (set.kind = 'font'),
      '"style"': set => (set.style = 'blob'),
      '"viewBox"': set => (set.viewBox = '0 0 24'),
      '"icons"': set => (set.icons = []),
      '"aliases"': set => (set.aliases = { a: 3 }),
      '"flip"': set => (set.flip = [1]),
      '"licence"': set => (set.licence = ''),
      '"close"': set => (set.icons = { close: [['path', 'd']] }),
    };
    for (const [part, change] of Object.entries(cases)) {
      const problems = withSet('wonky', set => change(set as Record<string, unknown>));
      expect(codes(problems)).toEqual(['IR809']);
      expect(problems[0]?.message).toContain(part);
    }
  });

  test('IR810 refuses a set that takes the base set name', () => {
    const problems = withSet('lucide', () => {});
    expect(codes(problems)).toContain('IR810');
    expect(problems.find(p => p.code === 'IR810')?.fix).toContain('another name');
    expect(problems.find(p => p.code === 'IR810')?.fix).toContain('pin');
  });

  test('IR807 an alias to an inherited name is not an icon', () => {
    const problems = withSet('shady', set => {
      set.aliases = { thing: 'constructor' };
    });
    expect(codes(problems)).toEqual(['IR807']);
  });

  test('a set a brand uses with one broken icon is refused by that icon and its fault, and not as unregistered', () => {
    for (const [nodes, said] of [
      [[['circle', { cx: 12 }]], 'gives "cx" a value that is not text'],
      [[['path', { d: 'M3 3h18' }, []]], 'has a drawing element that is not a tag and its attributes'],
      ['M3 3h18', 'is not a list of drawing elements'],
    ] as const) {
      const problems = checkWith(d => {
        const set = structuredClone(d.iconSets['material']!) as { name: string; icons: Record<string, unknown> };
        set.icons.close = nodes;
        d.iconSets['material'] = set as never;
      });
      expect(codes(problems)).toEqual(['IR809']);
      expect(problems[0]?.message).toBe(`The icon set "material" has an icon "close" that ${said}.`);
      expect(problems[0]?.where).toBe('assets/material.json: icons.close');
    }
  });

  test('IR802 a brand names a set that is not registered', () => {
    const problems = checkWith(d => {
      (d.brands.b as Record<string, string>)['--icon-set'] = 'nowhere';
    });
    expect(codes(problems)).toEqual(['IR802']);
    expect(problems[0]?.where).toBe('brands/b.css');
    expect(problems[0]?.message).toContain('"nowhere"');
    expect(problems[0]?.fix).toContain('"lucide" and "material"');
  });

  test('IR803 names the icon, the brand and the set', () => {
    const problems = checkPage([iconNode('rocket')]);
    expect(codes(problems)).toEqual(['IR803']);
    expect(problems[0]?.message).toContain('"rocket"');
    expect(problems[0]?.message).toContain('"b"');
    expect(problems[0]?.message).toContain('"material"');
    expect(problems[0]?.where).toBe('pages/test.json');
  });

  test('IR803 suggests the nearest names the set has', () => {
    const problems = checkPage([iconNode('serch')]);
    expect(codes(problems)).toContain('IR803');
    expect(problems.find(problem => problem.code === 'IR803')?.fix).toContain('"search"');
  });

  test('IR803 for a filled form a set lacks asks for that symbol filled, never another symbol', () => {
    const problems = checkPage([iconNode('search-filled')]);
    const fixes = problems.filter(problem => problem.code === 'IR803').map(problem => problem.fix);
    expect(fixes.length).toBeGreaterThan(0);
    for (const fix of fixes) {
      expect(fix).toContain('"search-filled"');
      expect(fix).toContain('the filled form of "search"');
      expect(fix).toContain('"mark"');
      expect(fix).not.toContain('star');
    }
  });

  test('a mark brings its filled form, also through a setting of a composition (IR834 where a set lacks it)', () => {
    const page: CompositionNode[] = [{ use: 'checkbox', props: { name: 'a', markicon: 'heart', label: 'Keep' } }, { use: 'one-mark', props: { symbol: 'material:bookmark' } }];
    let used: readonly string[] = [];
    const problems = checkWith(d => {
      addComposite(d, { name: 'one-mark', level: 'block', props: { type: 'object', properties: { symbol: { type: 'string', format: 'icon' } } }, composition: [{ use: 'checkbox', props: { name: 'b', markicon: { $bind: 'props.symbol' }, label: 'Keep' } }] });
      addPage(d, page);
      used = iconsUsed(d);
    });
    expect(used).toContain('heart-filled');
    expect(used).toContain('material:bookmark-filled');
    const marks = problems.filter(problem => problem.code === 'IR834');
    expect(marks.map(problem => problem.message.includes('bookmark-filled'))).toContain(true);
    expect(problems.filter(problem => problem.code === 'IR803')).toEqual([]);
  });

  test('IR803 an old name and a pinned name that exists are fine', () => {
    expect(checkPage([iconNode('add'), iconNode('star'), iconNode('lucide:rocket')])).toEqual([]);
  });

  test('IR803 and IR804 a built-in property name is not an icon or a set', () => {
    expect(codes(checkPage([iconNode('constructor')]))).toContain('IR803');
    expect(codes(checkPage([iconNode('__proto__')]))).toContain('IR803');
    expect(codes(checkPage([iconNode('constructor:x')]))).toEqual(['IR804']);
    expect(codes(checkPage([iconNode('material:toString')]))).toEqual(['IR804']);
  });

  test('IR804 a pin to a set that is not registered', () => {
    const problems = checkPage([iconNode('nowhere:star')]);
    expect(codes(problems)).toEqual(['IR804']);
    expect(problems[0]?.message).toContain('"nowhere"');
  });

  test('IR804 a pin to a set that lacks the icon', () => {
    const problems = checkPage([iconNode('material:rocket')]);
    expect(codes(problems)).toEqual(['IR804']);
    expect(problems[0]?.message).toContain('"rocket"');
  });

  test('IR805 a brand set lacks an icon the blocks draw', () => {
    const problems = checkWith(d => {
      const set = d.iconSets.material as Mutable<IconSet>;
      delete set.icons.close;
    });
    expect(codes(problems)).toContain('IR805');
    const found = problems.find(problem => problem.code === 'IR805');
    expect(found?.where).toBe('brands/b.css');
    expect(found?.message).toContain('"close"');
  });

  test('IR803 sees an icon named on a part of a composition, as "trigger.icon"', () => {
    const problems = checkPage([{ use: 'menu', text: { label: { $word: 'nav.home' } }, reach: { trigger: { icon: 'rocket' } } }]);
    expect(problems.find(problem => problem.code === 'IR803')?.message).toContain('"rocket"');
  });

  test('IR806 refuses an icon bound on a part, where the name cannot be known', () => {
    const problems = checkPage([{ use: 'menu', text: { label: { $word: 'nav.home' } }, reach: { trigger: { icon: { $bind: 'props.icon' } } } }]);
    expect(codes(problems)).toContain('IR806');
  });

  test('IR806 refuses a bound icon', () => {
    const problems = checkPage([iconNode({ $bind: 'props.icon' })]);
    expect(codes(problems)).toContain('IR806');
    expect(problems.find(problem => problem.code === 'IR806')?.fix).toContain('when');
  });

  test('an icon named by a field of a list with a fixed list of names is held to each of them (0212)', () => {
    const page = (names: readonly string[]) =>
      checkWith(d => {
        d.entries['icon-list'] = {
          name: 'icon-list',
          level: 'block',
          kind: 'composition',
          purpose: 'Test block.',
          file: 'blocks/icon-list.json',
          props: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, icon: { type: 'string', enum: names } } } } } },
          composition: [{ use: 'icon', each: { $bind: 'props.items' }, as: 'item', key: { $bind: 'item.id' }, props: { name: { $bind: 'item.icon' } } }],
        } as never;
      });
    expect(codes(page(['check', 'close']))).not.toContain('IR806');
    expect(codes(page(['check', 'close']))).not.toContain('IR803');
    expect(codes(page(['no-such-symbol']))).toContain('IR803');
  });

  const byStatus = (done: string): unknown => ({
    $bind: 'state.task.status',
    via: 'match',
    args: { to: 'done', then: done, else: { $bind: 'state.task.status', via: 'match', args: { to: 'todo', then: 'info', else: 'close' } } },
  });

  test('an icon picked from data by match, each answer typed in, needs no fixed list', () => {
    expect(codes(checkPage([iconNode(byStatus('check'))]))).not.toContain('IR806');
    const unknown = checkPage([iconNode(byStatus('no-such-symbol'))]).find(problem => problem.code === 'IR803');
    expect(unknown?.message).toContain('"no-such-symbol"');
  });

  test('an icon picked by a helper of your own, whose "returns" lists the names, needs no fixed list', () => {
    const problems = checkWith(d => {
      d.helpers['task.icon'] = {
        purpose: 'The symbol of a status.',
        value: { type: 'string' },
        returns: { type: 'string', enum: ['check', 'info'] },
        steps: { icon: { $bind: 'value', via: 'match', args: { to: 'done', then: 'check', else: 'info' } } },
        gives: { $bind: 'steps.icon' },
        cases: [{ value: 'done', gives: 'check' }],
      } as never;
      d.entries['icon-helper-page'] = { name: 'icon-helper-page', level: 'page', kind: 'composition', route: '/icon-helper', purpose: 'Test page.', file: 'pages/icon-helper-page.json', composition: [iconNode({ $bind: 'state.task.status', via: 'task.icon' })] } as never;
    });
    expect(codes(problems)).not.toContain('IR806');
  });

  test('the IR806 fix says how to pick an icon from data', () => {
    const fix = checkPage([iconNode({ $bind: 'props.icon' })]).find(problem => problem.code === 'IR806')?.fix;
    expect(fix).toContain('"match"');
    expect(fix).toContain('helper of your own');
    expect(fix).toContain('string:icon');
  });

  test('IR807 an alias points at an icon the set does not have', () => {
    const problems = checkWith(d => {
      const set = d.iconSets.material as Mutable<IconSet>;
      set.aliases = { ...set.aliases, sparkle: 'sparkles_gone' };
    });
    expect(codes(problems)).toEqual(['IR807']);
    expect(problems[0]?.where).toBe('assets/material.json: aliases.sparkle');
  });
});

test('a refused icon name is answered with real names by what it meant (#375)', () => {
  const asked = (name: string): string =>
    checkWith(d => addComposite(d, { name: 'one-icon', level: 'block', composition: [iconNode(name)] } as never))
      .filter(problem => problem.code === 'IR803')
      .map(problem => problem.fix)
      .join(' ');
  expect(asked('edit')).toContain('"pencil"');
  expect(asked('trash-2')).toContain('"trash"');
  expect(asked('more')).toContain('"ellipsis"');
});

test('a hostile icon name in a card costs little (#375)', () => {
  const run = (name: string): { took: number; refused: boolean } => {
    const started = performance.now();
    const found = checkWith(d => addComposite(d, { name: 'one-icon', level: 'block', composition: [iconNode(name)] } as never));
    return { took: performance.now() - started, refused: found.some(problem => problem.code === 'IR803') };
  };
  const plain = run('no-such-icon');
  const hostile = run(Array.from({ length: 20_000 }, (_, at) => `w${at}`).join('-').slice(0, 100_000));
  expect(hostile.refused).toBe(true);
  expect(hostile.took - plain.took).toBeLessThan(500);
});
