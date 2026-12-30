import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { BlockCard, Definition } from '@inregister/definition';
import { drawableTargets } from '@inregister/definition';
import { madeBy, typedColours, typedWords, withoutComments } from '../src/registry.ts';
import { SAMPLE, addPage, checkPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Web code for a coded block made by a test. `body` is what its `update` does. */
function code(className: string, body: string): string {
  return `import { IrBlock } from '@inregister/web/block';\nexport class ${className} extends IrBlock {\n  protected override update(): void {\n${body}\n  }\n}\n`;
}

/** Registers a coded block called "notice" the way a company would: a card and its web code. */
function register(definition: Mutable<Definition>, body: string, card: Partial<Omit<BlockCard, 'file'>> = {}, name = 'notice'): void {
  const className = `Ir${name.charAt(0).toUpperCase()}${name.slice(1)}`;
  const full: BlockCard = {
    name,
    level: 'block',
    kind: 'coded',
    purpose: 'A block registered by a test.',
    targets: { web: `${name}.ts` },
    madeFrom: [],
    text: { text: { shape: 'plain', required: true } },
    file: `../company/${name}.json`,
    ...card,
  };
  definition.entries[name] = structuredClone(full) as Mutable<BlockCard>;
  definition.sources[name] = { web: code(className, body) };
}

function checkRegistered(body: string, card: Partial<Omit<BlockCard, 'file'>> = {}): ReturnType<typeof checkWith> {
  return checkWith(definition => register(definition, body, card));
}

const PLAIN = `    const box = this.inner('div');\n    box.textContent = this.getAttribute('text') ?? '';`;

describe('the registry: one way in', () => {
  test('the sample passes, with a recipe, a block registered inside the product and one from outside it', () => {
    expect(SAMPLE.entries['dialog']?.file).toBe('../recipes/dialog/blocks/dialog.json');
    expect(SAMPLE.entries['wordmark']?.file).toBe('../registered/wordmark.json');
    expect(SAMPLE.sources['wordmark']?.['web']).toContain('export class IrWordmark');
  });

  test('every coded block in the sample names web code that exists', () => {
    for (const card of Object.values(SAMPLE.entries).filter(item => item.kind === 'coded')) {
      expect({ name: card.name, hasCode: SAMPLE.sources[card.name]?.['web'] !== undefined }).toEqual({ name: card.name, hasCode: true });
    }
  });

  test('a company atom made of plain wrappers passes', () => {
    expect(checkRegistered(PLAIN, { level: 'atom', control: 'self' })).toEqual([]);
  });

  test('IR701 when a coded block names no code', () => {
    const problems = checkWith(definition => {
      delete entry(definition, 'button').targets;
    });
    expect(codes(problems)).toEqual(['IR701']);
    expect(problems[0]?.fix).toContain('"targets"');
  });

  test('IR701 when the file a card names is not there', () => {
    const problems = checkWith(definition => {
      delete definition.sources['badge'];
    });
    // The pages that show a badge are warned about too, because the web can no longer draw it.
    expect([...new Set(codes(problems))]).toEqual(['IR701', 'IR712']);
    expect(problems[0]?.message).toContain('that file is not there');
  });

  test('IR702 when the code does not hold the element the name calls for', () => {
    const problems = checkWith(definition => {
      register(definition, PLAIN, { level: 'atom', control: 'self' });
      definition.sources['notice'] = { web: code('IrSomethingElse', PLAIN) };
    });
    expect(codes(problems)).toEqual(['IR702']);
    expect(problems[0]?.fix).toContain('export class IrNotice');
  });
});

/** A site's own coded atom, on an element none of the product's atoms makes. */
const OWN = { level: 'atom', control: 'canvas' } as const;
type Given = Partial<Omit<BlockCard, 'file'>>;

const make = (tag: string): string => `    this.append(document.createElement('${tag}'));`;
const atom = (body: string, card: Record<string, unknown> = {}, name = 'notice'): ReturnType<typeof checkWith> =>
  checkWith(definition => register(definition, body, { level: 'atom', control: 'span', ...card } as Given, name));

describe('the registry: only atoms are coded (IR720, 0128)', () => {
  test('a coded block is refused, even one that only makes plain wrappers', () => {
    const problems = checkRegistered(PLAIN);
    expect(codes(problems)).toEqual(['IR720']);
    expect(problems[0]?.severity).toBe('error');
    expect(problems[0]?.message).toBe('"notice" is a coded block, and only atoms are coded.');
    expect(problems[0]?.fix).toContain('composition');
  });

  test('saying what it is made from or built on does not let it through', () => {
    expect(codes(checkRegistered(PLAIN, { madeFrom: ['button'], builtOn: 'dialog' }))).toEqual(['IR720']);
  });
});

describe('the registry: an atom and its control', () => {
  test('IR714 when an atom does not name its control', () => {
    const problems = checkRegistered(PLAIN, { level: 'atom' });
    expect(codes(problems)).toEqual(['IR714']);
    expect(problems[0]?.message).toBe('"notice" is an atom, but its card does not name the control it makes.');
  });

  test('IR714 when the control is not an element name, or remakes names no setting', () => {
    expect(codes(checkRegistered(PLAIN, { level: 'atom', control: 'div.box' }))).toEqual(['IR714']);
    const problems = checkRegistered(PLAIN, { level: 'atom', control: 'div', remakes: ['rank'] });
    expect(codes(problems)).toEqual(['IR714']);
    expect(problems[0]?.where).toBe('../company/notice.json.remakes');
  });

  test('an atom that names its control, or itself, passes', () => {
    expect(checkRegistered(PLAIN, { level: 'atom', control: 'div' })).toEqual([]);
    expect(checkRegistered(PLAIN, { level: 'atom', control: 'self', props: { type: 'object', properties: { kind: { enum: ['a', 'b'] } } }, remakes: ['kind'] })).toEqual([]);
  });

  const covered: readonly (readonly [string, string])[] = [
    ['button', 'button'],
    ['a', 'link'],
    ['input', 'text-field'],
    ['select', 'select'],
    ['textarea', 'text-area'],
    ['h2', 'heading'],
    ['img', 'image'],
    ['label', 'field-label'],
    ['table', 'table'],
    ['th', 'table'],
    ['td', 'table'],
    ['caption', 'table'],
    ['details', 'disclosure'],
    ['summary', 'disclosure'],
    ['dialog', 'overlay'],
  ];
  for (const [tag, name] of covered) {
    test(`IR706 when an atom's code makes a <${tag}> that is not its control`, () => {
      const problems = atom(make(tag));
      expect(codes(problems)).toEqual(['IR706']);
      expect(problems[0]?.message).toContain(`makes its own <${tag}>`);
      expect(problems[0]?.message).toContain(`"${name}"`);
    });
  }

  test('IR706 also when the element is made with the base class helpers', () => {
    expect(codes(atom(`    this.inner('button');`))).toEqual(['IR706']);
    expect(codes(atom(`    this.wrap('form');`))).toEqual(['IR706']);
  });

  describe('an atom may draw its own element, but not a control another block already is (#254)', () => {
    test('IR706 for a button, with the fix saying to compose it (0068)', () => {
      const problems = atom(make('button'));
      expect(codes(problems)).toEqual(['IR706']);
      expect(problems[0]?.message).toContain('atom "notice"');
      expect(problems[0]?.fix).toContain('composition');
      expect(problems[0]?.fix).not.toContain('alsoMakes');
    });

    test('its own control and plain wrappers pass, and so does an element the atom itself covers', () => {
      expect(atom(make('canvas'), OWN)).toEqual([]);
      expect(atom(make('div'))).toEqual([]);
      expect(codes(atom(make('li'), {}, 'list')).includes('IR706')).toBe(false);
    });

    test('a left-out with a reason passes, without a reason or when the code never makes it it does not', () => {
      expect(atom(make('p'), { alsoMakes: { p: 'The paragraphs of this atom.' }, file: 'atoms/notice.json' })).toEqual([]);
      expect(codes(atom(make('p'), { alsoMakes: { p: '' }, file: 'atoms/notice.json' }))).toEqual(['IR706']);
      expect(codes(atom(make('div'), { alsoMakes: { p: 'Not used.' }, file: 'atoms/notice.json' }))).toEqual(['IR706']);
    });

    test('an atom a company registered may not leave out a control, but may leave out a structural element', () => {
      for (const tag of ['button', 'a', 'input', 'select', 'textarea', 'summary', 'details', 'dialog']) {
        const problems = atom(make(tag), { alsoMakes: { [tag]: 'The atom needs it.' } });
        expect(codes(problems)).toEqual(['IR715']);
        expect(problems[0]?.message).toContain(`<${tag}>`);
        expect(problems[0]?.message).toContain('no atom may');
      }
      for (const tag of ['p', 'li', 'code', 'figcaption', 'option', 'label']) {
        expect(atom(make(tag), { alsoMakes: { [tag]: 'Its own part.' } }).filter(problem => problem.message.includes('alsoMakes'))).toEqual([]);
      }
    });

    test('a card in the product base may not leave out a control either, now the tag and image are recipes (0068)', () => {
      const problems = atom(make('button'), { alsoMakes: { button: 'The remove part.' }, file: 'atoms/notice.json' });
      expect(codes(problems)).toEqual(['IR715']);
      expect(problems[0]?.fix).toContain('removable-tag and linked-image');
    });

    test('only the links of the product rich text, inside a document that comes as one value, are still allowed (0068)', () => {
      const links = { control: 'div', alsoMakes: { a: 'The links of the document.' } };
      expect(atom(make('a'), { ...links, file: 'atoms/rich-text.json' }, 'rich-text').filter(problem => problem.code === 'IR715')).toEqual([]);
      expect(codes(atom(make('a'), links, 'rich-text'))).toContain('IR715');
      expect(codes(atom(make('button'), { control: 'div', alsoMakes: { button: 'A button.' }, file: 'atoms/rich-text.json' }, 'rich-text'))).toContain('IR715');
    });
  });
});

describe('a block relabelled as an atom is refused, whatever alsoMakes says (IR723, 0137)', () => {
  const lists = (...tags: string[]): Record<string, unknown> => ({ alsoMakes: Object.fromEntries(tags.map(tag => [tag, 'A part of this atom.'])) });
  const makes = (...tags: string[]): string => tags.map(make).join('\n');

  test('a whole card, with a reason for each of its elements', () => {
    const problems = atom(makes('h3', 'p', 'img', 'ul', 'li'), lists('h3', 'p', 'img', 'ul', 'li'));
    expect(codes(problems)).toEqual(['IR723', 'IR723', 'IR723']);
    const said = problems.map(problem => problem.message).join('\n');
    expect(said).toContain('a <h3> is what "heading" already is');
    expect(said).toContain('a <img> is what "image" already is');
    expect(said).toContain('draws parts of "text" and "list"');
    expect(problems.every(problem => problem.fix?.includes('composition'))).toBe(true);
  });

  for (const [tag, name] of [['h2', 'heading'], ['img', 'image'], ['video', 'video'], ['form', 'form'], ['nav', 'region'], ['progress', 'progress']] as const) {
    test(`a <${tag}> alone is a whole atom, "${name}"`, () => {
      const problems = atom(make(tag), lists(tag));
      expect(codes(problems)).toEqual(['IR723']);
      expect(problems[0]?.message).toContain(`"${name}"`);
      // Without the reason, the fix does not say to give one.
      expect(atom(make(tag))[0]?.fix).not.toContain('alsoMakes');
    });
  }

  test('parts of two atoms are a block', () => {
    expect(codes(atom(makes('p', 'code'), lists('p', 'code')))).toEqual(['IR723']);
  });

  test('a chart with its own list or table of figures is one new thing', () => {
    expect(atom(makes('svg', 'ul', 'li'), lists('svg', 'ul', 'li'))).toEqual([]);
    const table = ['table', 'caption', 'thead', 'tbody', 'tr', 'th', 'td'];
    expect(atom(makes(...table), { ...OWN, ...lists(...table) })).toEqual([]);
  });

  test('a role typed onto a plain element is read as what it makes', () => {
    for (const body of [
      `this.setAttribute('role', 'button');`,
      `this.inner('span').role = "button";`,
      `this.setAttribute('role', this.on ? 'img' : 'button');`,
    ]) {
      const problems = atom(`    ${body}`);
      expect({ body, codes: codes(problems) }).toEqual({ body, codes: ['IR723'] });
      expect(problems[0]?.message).toContain('the role "button"');
    }
    for (const role of ['img', 'group', 'application']) expect({ role, problems: atom(`    this.setAttribute('role', '${role}');`) }).toEqual({ role, problems: [] });
    expect(atom(`    if (this.role === 'button') this.hidden = true;`)).toEqual([]);
  });

  test("the product's own atoms are held by their records and tests, not by this", () => {
    expect(codes(atom(makes('p', 'code'), { ...lists('p', 'code'), file: 'atoms/notice.json' }))).toEqual([]);
  });
});

describe('a site may not code a second copy of an atom (IR719, 0128)', () => {
  const taken: readonly (readonly [string, string])[] = [
    ['button', 'button'],
    ['a', 'link'],
    ['input', 'text-field'],
    ['h3', 'heading'],
    ['ul', 'list'],
    ['dialog', 'overlay'],
    ['p', 'text'],
  ];
  for (const [control, name] of taken) {
    test(`a <${control}> is taken, and the fix names "${name}" to compose`, () => {
      const problems = atom(make(control), { control });
      expect(codes(problems)).toEqual(['IR719']);
      expect(problems[0]?.message).toContain(`"${name}"`);
      expect(problems[0]?.fix).toStartWith('Compose ');
      expect(problems[0]?.fix).toContain(`"${name}" (`);
    });
  }

  test('the product makes button twice, and both pass', () => {
    expect([SAMPLE.entries['button'], SAMPLE.entries['toggle-button']].map(card => card?.kind === 'coded' && card.control)).toEqual(['button', 'button']);
    expect(checkWith(() => {})).toEqual([]);
  });

  test('a control no product atom makes, a plain wrapper, its own element and a drawing are welcome', () => {
    for (const control of ['canvas', 'iframe', 'div', 'span', 'self', 'svg']) expect({ control, problems: atom(PLAIN, { control }) }).toEqual({ control, problems: [] });
  });

  test('in a site built on a release, its own atoms folder is its own, and a released atom is the product\'s', () => {
    const problems = checkWith(definition => {
      definition.manifest = { ...definition.manifest, library: '../vendor/library' };
      definition.locked = [...definition.locked, 'button'];
      register(definition, make('button'), { level: 'atom', control: 'button', file: 'atoms/notice.json' } as Given);
    });
    expect(codes(problems.filter(problem => problem.where.includes('notice')))).toEqual(['IR719']);
  });
});

describe("an atom's code makes no other atom (IR721, 0128)", () => {
  const made = (body: string, card: Record<string, unknown> = OWN): ReturnType<typeof checkWith> => atom(body, card);

  for (const [what, body] of [
    ['createElement', `this.append(document.createElement('ir-button'));`],
    ["the element's own document", `this.append(this.ownerDocument.createElement("ir-button"));`],
    ['createElementNS', `this.append(document.createElementNS('http://www.w3.org/1999/xhtml', 'ir-button'));`],
    ['the base class helper', `this.inner('ir-button');`],
    ['the tag function', `this.append(document.createElement(blockTag('button')));`],
    ['a tag held in a constant', `const PRESS = 'ir-button';\n    this.append(document.createElement(PRESS));`],
    ['a typed constant of the tag function', `const press: string = blockTag('button');\n    this.append(document.createElement(press));`],
    ['the class', `this.append(new IrButton());`],
    ['markup handed to a helper', `this.draw('<div><ir-button></ir-button></div>');`],
    ['a template left to be parsed', 'this.markup = `\\n  <ir-button label="${this.id}"></ir-button>`;'],
    ['JSX', `return <ir-button label="x" />;`],
  ] as const) {
    test(`refused when made with ${what}, once`, () => {
      const problems = made(`    ${body}`);
      expect(codes(problems)).toEqual(['IR721']);
      expect(problems[0]?.severity).toBe('error');
      expect(problems[0]?.message).toContain('<ir-button>');
      expect(problems[0]?.message).toContain('the atom "button"');
      expect(problems[0]?.where).toBe('../company/notice.json: targets.web');
      expect(problems[0]?.fix).toContain('composition that places both');
    });
  }

  test('markup written with innerHTML is one problem, IR707', () => {
    expect(codes(made(`    this.innerHTML = '<ir-button></ir-button>';`))).toEqual(['IR707']);
  });

  test('one problem for each element made, however often', () => {
    const problems = made(`    this.append(document.createElement('ir-button'), new IrButton(), document.createElement('ir-badge'));`);
    expect(codes(problems)).toEqual(['IR721', 'IR721']);
  });

  test('a name part worked out after ir- is still an element of the list', () => {
    for (const name of ['`ir-${kind}`', `'ir-' + kind`]) expect(codes(made(`    this.append(document.createElement(${name}));`))).toEqual(['IR721']);
  });

  test("another of itself is refused too: a list of one atom is a composition", () => {
    for (const body of [`document.createElement('ir-notice')`, `new IrNotice()`]) expect(codes(made(`    this.append(${body});`))).toEqual(['IR721']);
  });

  test("the product's own atoms are held to it", () => {
    expect(codes(made(`    this.append(document.createElement('ir-button'));`, { control: 'span', file: 'atoms/notice.json' }))).toEqual(['IR721']);
  });

  test('reading is not making: selectors, names, types and comments pass', () => {
    const body = [
      `this.closest('ir-form');`,
      `this.querySelectorAll('div > ir-button, ir-toggle-button');`,
      `if (this.firstElementChild?.localName === 'ir-image') this.hidden = true;`,
      `const first = this.querySelector<IrButton>('ir-button') as IrButton | null;`,
      `if (first instanceof IrButton) first.focus();`,
      `// document.createElement('ir-button'), new IrButton(), '<ir-button></ir-button>'`,
      `this.dispatchEvent(new Event('ir-first'));`,
      `this.dataset.id = 'ir-reason';`,
      `console.warn('Put this inside an <ir-form>.');`,
    ].join('\n    ');
    expect(made(`    ${body}`)).toEqual([]);
  });

  test("no atom of the product makes an element of the list, in its own file or a helper beside it", () => {
    const folder = join(import.meta.dir, '../../web/src/blocks');
    const names = Object.keys(SAMPLE.entries);
    const found = readdirSync(folder).flatMap(file => madeBy(withoutComments(readFileSync(join(folder, file), 'utf8')), names).atoms.map(one => `${file}: ${one.tag}`));
    expect(found).toEqual([]);
  });
});

describe("what an atom's code writes as text (IR707, IR718, 0128)", () => {
  for (const [what, body] of [
    ['innerHTML', `this.innerHTML = '<button></button>';`],
    ['outerHTML', `this.outerHTML = '<a></a>';`],
    ['insertAdjacentHTML', `this.insertAdjacentHTML('beforeend', '<input>');`],
    ['a fragment from a string', `this.append(document.createRange().createContextualFragment('<input>'));`],
    ['a copy', `this.append(other.cloneNode(true));`],
  ] as const) {
    test(`IR707 for ${what}`, () => {
      expect(codes(atom(`    ${body}`, OWN))).toEqual(['IR707']);
    });
  }

  test('IR707 when a site\'s atom works out an element\'s name, which the product\'s atoms may', () => {
    const body = `    this.append(document.createElement(this.getAttribute('as') ?? 'div'));`;
    expect(codes(atom(body, OWN))).toEqual(['IR707']);
    expect(atom(body, { ...OWN, file: 'atoms/notice.json' })).toEqual([]);
    expect(codes(atom(`    this.append(document.createElementNS('http://www.w3.org/1999/xhtml', 'button'));`, { control: 'svg' }))).toEqual(['IR707']);
  });

  test('IR718 for a look written as text, by any of the ways', () => {
    for (const body of [
      `this.style.cssText = 'padding:13px';`,
      `this.setAttribute('style', 'padding:13px');`,
      `this.style = 'padding:13px';`,
      `const sheet = document.createElement('style');`,
      `new CSSStyleSheet().replaceSync('button { padding: 13px }');`,
    ]) {
      const problems = atom(`    ${body}`, OWN);
      expect({ body, codes: codes(problems) }).toEqual({ body, codes: ['IR718'] });
    }
  });

  test('one property set by name, and reading a style, are not looks written as text', () => {
    expect(atom(`    this.style.setProperty('--share', '1');\n    this.style.display = 'block';\n    if (this.style.color === '') this.removeAttribute('style');`, OWN)).toEqual([]);
  });
});

describe('reading code with patterns', () => {
  test('comments are not read as code, and text inside quotes is kept', () => {
    const code = withoutComments(`// createElement('button')\n/* createElement('a') */\nconst url = 'http://x'; createElement('div');`);
    expect(madeBy(code).elements).toEqual(['div']);
    expect(code).toContain("'http://x'");
  });

  test('a blank filled from a value is not words', () => {
    expect(typedWords('x.textContent = `${count}`; x.textContent = ``; x.append(node);')).toEqual([]);
    expect(typedWords("x.textContent = 'Hello'; x.title = `Hi ${name}`;")).toEqual(['Hello', 'Hi ${name}']);
  });

  test('class names are not colours, and colours are', () => {
    expect(typedColours("x.className = 'bg-ir-surface text-(--tip-text)';")).toEqual([]);
    expect(typedColours("x.style.color = 'oklch(0.7 0.1 200)'; y = '#fff';")).toEqual(['oklch(', '#fff']);
  });
});

describe('other names', () => {
  test('an unknown name that is another name gets the real block named', () => {
    const problems = checkPage([{ use: 'modal' }]);
    expect(codes(problems)).toEqual(['IR101']);
    expect(problems[0]?.message).toContain('"modal" is another name for "dialog"');
    expect(problems[0]?.fix).toStartWith('Use "dialog" (');
  });

  for (const [alias, name] of [
    ['skeleton', 'placeholder'],
    ['spinner', 'busy'],
    ['loader', 'busy'],
    ['separator', 'divider'],
    ['textarea', 'text-area'],
    ['toggle', 'switch'],
  ] as const) {
    test(`"${alias}" leads to "${name}"`, () => {
      expect(SAMPLE.entries[name]?.aliases).toContain(alias);
    });
  }

  test('IR119 when another name is the name of a block', () => {
    const problems = checkWith(definition => {
      entry(definition, 'busy').aliases = ['spinner', 'button'];
    });
    expect(codes(problems)).toEqual(['IR119']);
  });

  test('IR119 when two blocks claim the same other name', () => {
    const problems = checkWith(definition => {
      entry(definition, 'badge').aliases = ['spinner'];
    });
    expect(codes(problems)).toEqual(['IR119']);
    expect(problems[0]?.message).toContain('and so does');
  });
});

describe('shadowing a released block\'s other name', () => {
  test('IR133, not IR119, when a registered block is named like a released block\'s other name', () => {
    const problems = checkWith(definition => {
      (definition.locked as string[]).push('busy');
      register(definition, "this.textContent = 'x';", {}, 'spinner');
    });
    expect(codes(problems.filter(problem => problem.code.startsWith('IR11') || problem.code === 'IR133'))).toEqual(['IR133']);
    expect(problems.find(problem => problem.code === 'IR133')?.severity).toBe('warning');
  });

  test('IR119 still, when the block that lists the other name is not released', () => {
    const problems = checkWith(definition => {
      register(definition, "this.textContent = 'x';", {}, 'spinner');
    });
    expect(codes(problems.filter(problem => problem.code === 'IR119'))).toEqual(['IR119']);
  });
});

describe('left out on purpose', () => {
  test('toast is no longer left out: it is a composition that waits for the reader (0061, #226)', () => {
    expect(SAMPLE.leftOut.find(item => item.name === 'toast')).toBeUndefined();
    expect(SAMPLE.entries['toast']?.kind).toBe('composition');
    expect(SAMPLE.entries['toast']?.aliases).toContain('snackbar');
  });

  test('hover card and auto-playing carousel are left out, each with a reason and what to use instead', () => {
    const named = (name: string) => SAMPLE.leftOut.find(item => item.name === name);
    expect(named('hover-card')?.use).toEqual(['popover']);
    expect(named('hover-card')?.reason).toContain('keyboard');
    expect(named('auto-playing-carousel')?.use).toEqual(['list']);
    expect(named('auto-playing-carousel')?.reason).toContain('Moving content');
    // A custom select is built now, as a composition (#227), so it is no longer left out.
    expect(named('custom-styled-select')).toBeUndefined();
    for (const name of ['hover-card', 'auto-playing-carousel']) expect(SAMPLE.entries[name]).toBeUndefined();
  });

  test('IR120 when a page asks for a hover card, and the fix names the popover', () => {
    const problems = checkPage([{ use: 'hover-card' }]);
    expect(codes(problems)).toEqual(['IR120']);
    expect(problems[0]?.fix).toContain('"popover"');
  });

  test('IR120 when a page asks for a left-out name, with the reason', () => {
    const problems = checkPage([{ use: 'auto-playing-carousel' }]);
    expect(codes(problems)).toEqual(['IR120']);
    expect(problems[0]?.message).toContain('left out of the shared list on purpose. Moving content that will not sit still');
    expect(problems[0]?.fix).toContain('"list"');
  });

  test('IR120 when a page asks for another name of a left-out thing', () => {
    const problems = checkPage([{ use: 'hovercard' }]);
    expect(codes(problems)).toEqual(['IR120']);
    expect(problems[0]?.message).toContain('"hovercard" (another name for "hover-card")');
  });

  test('a company may still register its own hover card, and then the check passes', () => {
    const problems = checkWith(definition => {
      register(definition, PLAIN, { level: 'atom', control: 'self' }, 'hovercard');
      addPage(definition, [{ use: 'hovercard', text: { text: { $word: 'nav.how' } } }]);
    });
    expect(problems).toEqual([]);
  });

  test('IR121 when a left-out item points at a block that does not exist', () => {
    const problems = checkWith(definition => {
      definition.leftOut.push({ name: 'carousel', reason: 'It hides most of what it holds.', instead: 'Show the items in a list.', use: ['gallery'] });
    });
    expect(codes(problems)).toEqual(['IR121']);
  });
});

describe('which targets can draw an entry', () => {
  test('everything in the sample can be drawn on the web', () => {
    const able = drawableTargets(SAMPLE);
    expect(Object.entries(able).filter(([, targets]) => !targets.includes('web'))).toEqual([]);
  });

  test('IR712 warns when a page uses something a wanted target cannot draw', () => {
    const problems = checkWith(definition => {
      definition.manifest.targets = ['web', 'swift'];
    });
    expect(new Set(codes(problems))).toEqual(new Set(['IR712']));
    expect(problems.every(problem => problem.severity === 'warning')).toBe(true);
    const dialog = problems.find(problem => problem.message.includes('"dialog"'));
    expect(dialog?.message).toBe('"atoms-page" uses "dialog", which the "swift" target cannot draw yet.');
    // The dialog is a composition (0056): the code a target needs is its atoms'.
    expect(dialog?.fix).toContain('"overlay", "row", "stack", "heading", "text" and "button"');
  });

  test('a composite can be drawn only where everything it uses can', () => {
    const copy = structuredClone(SAMPLE) as Mutable<Definition>;
    delete copy.sources['button'];
    const able = drawableTargets(copy as Definition);
    expect(able['button']).toEqual([]);
    expect(able['plan-card']).toEqual([]);
    expect(able['pricing-page']).toEqual([]);
    expect(able['heading']).toEqual(['web']);
  });
});

describe('IR713: code that sits beside a file of the same name', () => {
  /** Lays out a folder for the card "notice" and returns what the check says about it. */
  function checkFolder(layout: Record<string, string>, web: string): ReturnType<typeof checkWith> {
    const dir = mkdtempSync(join(tmpdir(), 'inregister-twins-'));
    try {
      for (const [path, text] of Object.entries(layout)) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
      }
      return checkWith(definition => {
        register(definition, PLAIN, { targets: { web } });
        (definition as { root: string }).root = join(dir, 'definition');
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  test('is refused, because an import without an extension could reach the card instead of the code', () => {
    const found = checkFolder({ 'company/notice.json': '{}', 'company/notice.ts': '' }, 'notice.ts').filter(problem => problem.code === 'IR713');
    expect(found.length).toBe(1);
    expect(found[0]?.message).toContain('notice.json');
    expect(found[0]?.fix).toContain('notice/web.ts');
  });

  test('is not raised for code in a folder of its own', () => {
    const problems = checkFolder({ 'company/notice.json': '{}', 'company/notice/web.ts': '' }, 'notice/web.ts');
    expect(problems.filter(problem => problem.code === 'IR713')).toEqual([]);
  });
});

describe('what is kept from reading code', () => {
  test('the same code is read once, changed code again, and each list of names on its own', () => {
    const code = "const made = new IrKeptReading(); inner('div');";
    expect(madeBy(code).atoms).toEqual([]);
    expect(madeBy(code, ['kept-reading']).atoms.map(one => one.tag)).toEqual(['ir-kept-reading']);
    expect(madeBy(code).atoms).toEqual([]);
    expect(madeBy(code)).toBe(madeBy(code));
    expect(madeBy(code.replace('div', 'button')).elements).toEqual(['button']);
  });
});

describe("the ways an atom could be relabelled are read too (IR706, IR707, IR721, IR722, 0128)", () => {
  const made = (body: string): string[] => codes(atom(`    ${body}`, OWN));

  test('a type between a maker and its name does not hide it', () => {
    expect(made(`this.inner<HTMLButtonElement>('button');`)).toEqual(['IR706']);
    expect(made(`document.createElement?.('button');`)).toEqual(['IR706']);
  });

  test('an element made with new is made', () => {
    expect(made(`this.append(new Image());`)).toEqual(['IR706']);
    expect(made(`this.append(new window.Option());`)).toEqual(['IR706']);
  });

  test('createElement handed on is not read as a name, so it is refused', () => {
    for (const body of [`const make = document.createElement.bind(document);`, `document['createElement']('button');`, `const { createElement } = document;`, `const make = this.inner.bind(this);`]) {
      expect({ body, codes: made(body) }).toEqual({ body, codes: ['IR707'] });
    }
  });

  test("an atom's class under another name, or fetched by its element name, is that atom", () => {
    for (const body of [`const Base = IrButton;\n    this.append(new Base());`, `this.append(new (customElements.get('ir-button'))());`, `const Press = customElements.get('ir-button') as typeof HTMLElement;\n    this.append(new Press());`]) {
      expect({ body, codes: made(body) }).toEqual({ body, codes: ['IR721'] });
    }
  });

  test('asking whether an element is there makes nothing', () => {
    expect(made(`if (customElements.get('ir-button') === undefined) return;`)).toEqual([]);
  });

  test("IR722 for an atom built on another atom's class, by its name or another", () => {
    for (const body of [`class Press extends IrButton {}`, `const Base = IrButton;\n    class Press extends Base {}`, `class Press extends (customElements.get('ir-button') as typeof HTMLElement) {}`]) {
      const problems = atom(`    ${body}`, OWN);
      expect({ body, codes: codes(problems) }).toEqual({ body, codes: ['IR722'] });
      expect(problems[0]?.fix).toContain('Extend IrBlock');
    }
  });

  test("an atom that imports another atom's class and builds on it or makes it is still refused", () => {
    const two = (body: string): string[] =>
      codes(
        checkWith(definition => {
          register(definition, PLAIN, { level: 'atom', control: 'self' }, 'bars');
          register(definition, `    ${body}`, { level: 'atom', control: 'self' });
          definition.sources['notice'] = { web: `import { IrBars } from './bars.ts';\n${definition.sources['notice']?.['web'] ?? ''}` };
        }),
      );
    expect(two('this.append(new IrBars());')).toEqual(['IR721']);
    expect(two('class More extends IrBars {}')).toEqual(['IR722']);
  });

  test('a file the atom imports from its own folder is read as the atom is', () => {
    const problems = checkWith(definition => {
      register(definition, PLAIN, { level: 'atom', control: 'self' });
      definition.codeBeside = { notice: [`export const press = (): Element => document.createElement('button');`] };
    });
    expect(codes(problems)).toEqual(['IR706']);
  });
});
