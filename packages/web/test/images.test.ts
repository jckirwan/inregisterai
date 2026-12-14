import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Img { class: string | null; alt: string | null; src: string | null; width: string | null; height: string | null; loading: string | null }
interface Drawn { imgs: Img[]; missing: string | undefined; classes: string }
interface Seen {
  sampleLogoEn: Drawn; sampleLogoEs: Drawn; sampleLandscape: Drawn; sampleUnknown: Drawn;
  door: Drawn; doorEs: Drawn; doorRegion: Drawn; doorOther: Drawn; pair: Drawn; mist: Drawn; mute: Drawn; toString: Drawn; none: Drawn;
  renamed: { first: string; second: string };
  pictures: Record<'listed' | 'attribute' | 'otherHost' | 'plainHttp' | 'script' | 'noAlt' | 'notObject', Drawn>;
  warned: string[];
}

let seen: Seen;
beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'images.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('the image block draws a registered image by name', () => {
  test('the sample logo is drawn once for each picture, each with its size and the alt text in the page language', () => {
    expect(seen.sampleLogoEn.imgs.map(img => img.class?.split(' ')[0])).toEqual(['ir-img-logo-default', 'ir-img-logo-b', 'ir-img-logo-c']);
    expect(seen.sampleLogoEn.imgs.every(img => /^\/assets\/files\/[0-9a-f]{64}\.svg$/.test(img.src ?? ''))).toBe(true);
    expect(seen.sampleLogoEn.imgs.every(img => img.width === '32' && img.height === '32')).toBe(true);
    expect(seen.sampleLogoEn.imgs.every(img => img.alt === 'The InRegisterAi mark')).toBe(true);
    expect(seen.sampleLogoEs.imgs.every(img => img.alt === 'El símbolo de InRegisterAi')).toBe(true);
    expect(new Set(seen.sampleLogoEn.imgs.map(img => img.src)).size).toBe(3);
  });

  test('an image with one picture draws one, always shown, with the room it needs', () => {
    expect(seen.sampleLandscape.imgs).toHaveLength(1);
    expect(seen.sampleLandscape.imgs[0]).toMatchObject({ class: 'ir:block ir:h-auto ir:max-w-full', alt: 'A hill under a pale sun.', width: '320', height: '180', loading: 'lazy' });
    expect(seen.door.imgs[0]).toMatchObject({ src: '/assets/files/aa.png', width: '40', height: '20', alt: 'A red door' });
  });

  test('the alt text follows the language, then the language without its region, then the default language', () => {
    expect(seen.door.imgs[0]?.alt).toBe('A red door');
    expect(seen.doorEs.imgs[0]?.alt).toBe('Una puerta roja');
    expect(seen.doorRegion.imgs[0]?.alt).toBe('Una puerta roja');
    expect(seen.doorOther.imgs[0]?.alt).toBe('A red door');
  });

  test('a brand with its own picture has it drawn beside the default, at its own size and address', () => {
    expect(seen.pair.imgs.map(img => img.class?.split(' ')[0])).toEqual(['ir-img-pair-default', 'ir-img-pair-b']);
    expect(seen.pair.imgs[1]).toMatchObject({ src: 'https://registry.example/assets/files/cc.svg', width: '64', height: '32' });
  });

  test('a decorative image has empty alt text, which hides it from a screen reader', () => {
    expect(seen.mist.imgs).toHaveLength(1);
    expect(seen.mist.imgs[0]?.alt).toBe('');
    expect(seen.mist.missing).toBeUndefined();
  });

  test('draws nothing, and says what is missing, for an unregistered name, no name, or alt text in no language', () => {
    expect(seen.sampleUnknown).toMatchObject({ imgs: [], missing: 'name' });
    expect(seen.toString).toMatchObject({ imgs: [], missing: 'name' });
    expect(seen.none).toMatchObject({ imgs: [], missing: 'name' });
    expect(seen.mute).toMatchObject({ imgs: [], missing: 'alt' });
  });

  test('changing the name draws the new picture in the same block', () => {
    expect(seen.renamed).toEqual({ first: '/assets/files/aa.png', second: '/assets/files/dd.png' });
  });
});

describe('the image block draws a picture from content, only from a listed host (0031)', () => {
  test('a picture on a listed host is drawn with its alt text and size', () => {
    expect(seen.pictures.listed.imgs).toEqual([{ class: 'ir:block ir:h-auto ir:max-w-full', alt: 'The team', src: 'https://pictures.example.com/team.jpg', width: '640', height: '360', loading: 'lazy' }]);
    expect(seen.pictures.listed.missing).toBeUndefined();
  });

  test('a picture handed in as JSON takes the same shaping as a registered one', () => {
    expect(seen.pictures.attribute.imgs[0]?.class).toContain('ir:object-contain');
    expect(seen.pictures.attribute.imgs[0]?.class).toContain('ir-ratio-wide');
  });

  test('an address that is not https: on a listed host draws nothing', () => {
    for (const drawn of [seen.pictures.otherHost, seen.pictures.plainHttp, seen.pictures.script, seen.pictures.notObject]) expect(drawn).toMatchObject({ imgs: [], missing: 'picture' });
  });

  test('a picture with blank alt text draws nothing', () => {
    expect(seen.pictures.noAlt).toMatchObject({ imgs: [], missing: 'alt' });
  });

  test('each refusal says why on the console', () => {
    expect(seen.warned).toHaveLength(5);
    expect(seen.warned[0]).toContain('elsewhere.example.org');
  });
});
