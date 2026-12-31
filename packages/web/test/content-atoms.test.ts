import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  richText: { outline: unknown[]; picture: string | null; heading: string; warned: string[] };
  oddText: { outline: unknown[]; warned: number };
  busy: { plain: string; huge: string; typed: string };
  badgePlain: string;
  badgeSteps: string;
  tag: { withButton: { classes: string; button: string | null; missing: string | null }; plain: { classes: string; button: boolean; missing: string | null } };
  image: { plain: string; halo: string; glowOnly: string };
  both: { image: { classes: string; alt: string | null; src: string | null }; rich: { pictures: [string | null, string | null][]; leftOut: number } };
}

let seen: Seen;
beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'content-atoms.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

const words = (classes: string): string[] => classes.split(' ');

describe('rich text draws what a CMS sends, and loses nothing in silence', () => {
  test('headings, paragraphs, bulleted and numbered lists, a list inside an item, and a registered picture', () => {
    expect(seen.richText.outline).toEqual([
      'h2:What we cook',
      'p:Every day:',
      { ul: [{ li: [{ ul: ['li:Rye'] }] }, 'li:Soup'] },
      { ol: ['li:Order', 'li:Eat'] },
      { div: ['img:'] },
    ]);
    expect(seen.richText.picture).toBe('A hill under a pale sun.');
  });

  test('a heading takes the brand heading face and a step of the type scale, never a size of its own', () => {
    expect(words(seen.richText.heading)).toEqual(expect.arrayContaining(['ir:ir-type-heading-2', 'ir-size-heading']));
  });

  test('a table the CMS sent is left out with a warning, and nothing else is', () => {
    expect(seen.richText.warned).toHaveLength(1);
    expect(seen.richText.warned[0]).toContain('"table" block');
  });

  test('a picture that is not registered draws nothing, a level 1 heading is a paragraph, and an item deeper than its list still shows', () => {
    expect(seen.oddText.outline).toEqual(['p:Big', { ul: ['li:Deep'] }]);
    expect(seen.oddText.warned).toBe(2);
  });
});

describe('the busy ring takes a step of the icon scale', () => {
  test('the shared icon size by default, a step when given, and a typed-in size is ignored', () => {
    expect(words(seen.busy.plain)).toContain('ir:size-ir-icon');
    expect(words(seen.busy.huge)).toContain('ir-iconsize-huge');
    expect(words(seen.busy.huge)).not.toContain('ir:size-ir-icon');
    expect(words(seen.busy.typed)).toContain('ir:size-ir-icon');
  });
});

describe('badges and tags take size, face and padding steps', () => {
  test('a badge keeps its compact look with no steps', () => {
    expect(words(seen.badgePlain)).toEqual(expect.arrayContaining(['ir:font-ir-body', 'ir:text-(length:--text-badge)', 'ir:h-(--badge-height)', 'ir:px-ir-2']));
  });

  test('a badge given steps reads them from the brand, and its height follows its words', () => {
    expect(words(seen.badgeSteps)).toEqual(expect.arrayContaining(['ir-face-code', 'ir-size-body', 'ir-paddingblock-2', 'ir-paddinginline-3']));
    for (const fixed of ['ir:font-ir-body', 'ir:text-(length:--text-badge)', 'ir:h-(--badge-height)', 'ir:px-ir-2']) expect(words(seen.badgeSteps)).not.toContain(fixed);
  });

  test('a tag with something at its end draws it inside, after the words, with room at the start only', () => {
    expect(seen.tag.withButton.button).toBe('Remove red');
    expect(words(seen.tag.withButton.classes)).toContain('ir:ps-ir-2');
    expect(seen.tag.withButton.missing).toBeNull();
  });

  test('a tag with nothing at its end is a plain filled chip with even room, and nothing is said to be missing', () => {
    expect(seen.tag.plain.button).toBe(false);
    expect(words(seen.tag.plain.classes)).toEqual(expect.arrayContaining(['ir:px-ir-2', 'ir-fill-data-2']));
    expect(seen.tag.plain.missing).toBeNull();
  });
});

describe('an image may have a ring and a glow from the brand', () => {
  test('no ring and no glow unless asked for', () => {
    expect(seen.image.plain).toBe('ir:block ir:h-auto ir:max-w-full');
  });

  test('a round photo with a ring and a glow reads each from a brand step', () => {
    expect(words(seen.image.halo)).toEqual(expect.arrayContaining(['ir-round-round', 'ir-ring-thin', 'ir-glow-soft', 'ir:ir-halo']));
  });

  test('a glow alone draws no ring', () => {
    expect(words(seen.image.glowOnly)).toEqual(expect.arrayContaining(['ir-glow-strong', 'ir:ir-halo']));
    expect(seen.image.glowOnly).not.toContain('ir-ring-');
  });
});

describe('a picture from content and a registered one are drawn the same way (0031)', () => {
  test('a content picture takes the ring, the glow and the round shape', () => {
    expect(words(seen.both.image.classes)).toEqual(expect.arrayContaining(['ir-round-round', 'ir-ring-thin', 'ir-glow-soft', 'ir:ir-halo']));
    expect(seen.both.image).toMatchObject({ alt: 'The team', src: 'https://pictures.example.com/team.jpg' });
  });

  test('rich text draws a resolved asset on a listed host and leaves out one from another host', () => {
    expect(seen.both.rich.pictures).toEqual([['https://pictures.example.com/a.jpg', 'Photo listed']]);
    expect(seen.both.rich.leftOut).toBe(1);
  });
});
