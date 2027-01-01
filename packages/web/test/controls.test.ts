import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Anchor {
  target: string | null;
  rel: string | null;
  name: string;
  hint: string | null;
  icon: string | null;
  classes: string[];
}

interface Seen {
  newTab: Anchor;
  newTabNoHint: Anchor;
  sameTab: Anchor;
  newTabOwnIcon: { icons: number; own: boolean };
  pageNewWindow: Anchor;
  pageHere: Anchor;
  bareBold: string[];
  bareRegular: string[];
  tonedLink: string[];
  tonedPrimary: string[];
  tonedButton: string[];
  plainClose: string[];
  bareClose: { button: string[]; icon: string[]; name: string };
  quietClose: string[];
  shortText: string[];
  shortLoud: string[];
  navLink: string[];
  opener: string[];
  bareArrow: string[];
  bareOpenerButton: string[];
  openerButton: string[];
  softTag: string[];
  edgeNoFill: string[];
  plainTag: string[];
  softBadge: string[];
  plainBadge: string[];
  capped: string[];
  logo: string[];
  linked: Anchor & { img: string | null; href: string | null; links: number; underline: boolean };
  linkedNoHint: Anchor & { links: number };
  linkedHere: { links: number; images: number };
  whilePending: { children: number; missing: string | null; images: number };
  answered: { src: string | null; alt: string | null; missing: string | null };
  offList: { images: number; missing: string | null };
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'controls.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('opens: a link in a new window, and the look of an outside link\'s name (#140)', () => {
  test('a new window carries target and rel, its words follow the label, and the brand symbol shows', () => {
    for (const link of [seen.newTab, seen.pageNewWindow]) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener noreferrer');
      expect(link.hint).toBe('ir:sr-only');
      expect(link.icon).toBe('true');
    }
    expect(seen.newTab.name).toBe('Profile opens in a new window');
    expect(seen.pageNewWindow.name).toBe('Pricing opens in a new window');
  });
  test('a use with an icon of its own keeps it, with no second symbol', () => {
    expect(seen.newTabOwnIcon).toEqual({ icons: 1, own: true });
  });
  test('opens here is the default, on link as on outside-link', () => {
    expect(seen.pageHere.target).toBeNull();
    expect(seen.pageHere.name).toBe('Pricing');
  });
  test('with no hint it opens where it is, and a plain link has neither target nor rel', () => {
    for (const link of [seen.newTabNoHint, seen.sameTab]) {
      expect(link.target).toBeNull();
      expect(link.rel).toBeNull();
      expect(link.name).toBe('Profile');
    }
  });
  test('size, weight, face and case are steps, and the line goes where it is asked to (0272)', () => {
    expect(seen.bareBold).toEqual(expect.arrayContaining(['ir-size-lede', 'ir-weight-bold', 'ir-face-heading', 'ir-case-upper']));
    expect(seen.bareBold).not.toContain('ir:underline');
    expect(seen.bareBold).not.toContain('ir:text-ir-size-body');
    expect(seen.bareRegular).not.toContain('ir:underline');
  });
});

describe('button looks (#141)', () => {
  test("an icon takes its own size and tone, but no tone on a filled button", () => {
    expect(seen.tonedLink).toEqual(expect.arrayContaining(['ir-iconsize-large', 'ir-icontone-accent']));
    expect(seen.tonedLink).not.toContain('ir:size-ir-icon');
    expect(seen.tonedButton).toEqual(expect.arrayContaining(['ir-iconsize-small', 'ir-icontone-accent']));
    expect(seen.tonedPrimary.filter(one => one.startsWith('ir-icontone-'))).toEqual([]);
  });
  test('a close button takes an emphasis, and the text emphasis is the bare symbol in a tone, still at tap size', () => {
    expect(seen.plainClose).toContain('ir:bg-ir-button-surface');
    expect(seen.quietClose).toEqual(expect.arrayContaining(['ir-emphasis-quiet', 'ir-quiet-edge']));
    expect(seen.bareClose.button).toEqual(expect.arrayContaining(['ir:bg-transparent', 'ir:min-h-ir-tap', 'ir:min-w-ir-tap']));
    expect(seen.bareClose.button).not.toContain('ir:ir-frame-button');
    expect(seen.bareClose.icon).toContain('ir-icontone-accent');
    expect(seen.bareClose.name).toBe('Close');
  });
  test('a text button with reach words is as short as its words; any other button keeps the brand\'s button height', () => {
    expect(seen.shortText).not.toContain('ir:min-h-ir-tap');
    expect(seen.shortText).not.toContain('ir:py-ir-2');
    expect(seen.shortLoud).toContain('ir:min-h-ir-button');
  });
});

describe('a navigation may drop a link\'s line and give its items room; the arrow has its own gap and size (#283, 0065)', () => {
  test('a link keeps its underline class, and a rule keyed on a nav reads the brand line colour', () => {
    expect(seen.navLink).toContain('ir:underline');
    expect(seen.navLink).toContain('ir:[:where(nav)_&]:decoration-(color:--nav-link-line-colour)');
  });
  test('a link and a words-only button that opens a box get the item room inside them, where a hover fill covers it; a filled one does not', () => {
    expect(seen.navLink).toContain('ir-nav-item');
    expect(seen.bareOpenerButton).toContain('ir-nav-item');
    expect(seen.openerButton).not.toContain('ir-nav-item');
  });
  test('the arrow reads the brand arrow size, and adds only what its gap differs from the button gap', () => {
    expect(seen.opener).toContain('ir:size-(--arrow-size)');
    expect(seen.opener).toContain('ir:-me-[var(--arrow-outset)]');
    expect(seen.opener).not.toContain('ir:size-ir-icon');
    expect(seen.bareArrow).not.toContain('ir:-me-[var(--arrow-outset)]');
    expect(seen.opener).toContain('ir:ms-[calc(var(--arrow-gap)_-_var(--space-2))]');
  });
});

describe('tag and badge weight, corners and edge (#149)', () => {
  test('weight and corners are steps in place of the medium weight and the pill', () => {
    expect(seen.softTag).toEqual(expect.arrayContaining(['ir-weight-regular', 'ir-round-control']));
    expect(seen.softTag).not.toContain('ir:font-medium');
    expect(seen.softBadge).toEqual(expect.arrayContaining(['ir-weight-bold', 'ir-round-none']));
    expect(seen.plainBadge).toEqual(expect.arrayContaining(['ir:font-medium', 'ir:rounded-[calc(var(--radius-control)*99)]']));
  });
  test('a filled tag may have no edge; a tag with no fill keeps it', () => {
    expect(seen.softTag).not.toContain('ir:ir-frame-badge');
    expect(seen.edgeNoFill).toContain('ir:ir-frame-badge');
    expect(seen.plainTag).toContain('ir:ir-frame-badge');
  });
});

describe('pictures: a height cap, a place, a link to full size (#150, #268)', () => {
  test('a height step cuts the picture, placed from the top', () => {
    expect(seen.capped).toEqual(expect.arrayContaining(['ir-maxheight-regular', 'ir:w-full', 'ir:object-cover', 'ir:object-top']));
  });
  test('a picture that keeps its shape moves to the end of its line', () => {
    expect(seen.logo).toContain('ir:ms-auto');
  });
  test('an outside-link holding an image is the picture as a link: one anchor round it, named by the alt text and the words, with no line (#268)', () => {
    expect(seen.linked.links).toBe(1);
    expect(seen.linked.underline).toBe(false);
    expect(seen.linked.target).toBe('_blank');
    expect(seen.linked.rel).toBe('noopener noreferrer');
    expect(seen.linked.href).toBe('https://pictures.example.com/shot.png');
    expect(seen.linked.img).toBe('The home page');
    expect(seen.linked.name.trim()).toBe('opens in a new window');
  });
  test('a picture link opens here unless it says new, and an image alone draws no link of its own (#268)', () => {
    expect(seen.linkedNoHint.links).toBe(1);
    expect(seen.linkedNoHint.target).toBeNull();
    expect(seen.linkedHere).toEqual({ links: 0, images: 1 });
  });
});

describe("a picture from a call's answer (#138)", () => {
  test('while the answer is pending nothing is drawn, so there is no broken picture', () => {
    expect(seen.whilePending.images).toBe(0);
    expect(seen.whilePending.children).toBe(0);
  });
  test('when the answer arrives the picture is drawn from it', () => {
    expect(seen.answered).toEqual({ src: 'https://pictures.example.com/shot.png', alt: 'The home page', missing: null });
  });
  test('an answer on a host that is not listed draws nothing', () => {
    expect(seen.offList).toEqual({ images: 0, missing: 'picture' });
  });
});
