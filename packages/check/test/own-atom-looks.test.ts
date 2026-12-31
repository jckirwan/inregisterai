import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, Definition } from '@inregister/definition';
import { typedLooks, unmadeClasses } from '../src/registry.ts';
import { checkWith, codes, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Registers a site's own coded atom called "company-chart", its card and its web code, the way a company would. */
function chart(body: string): ReturnType<typeof checkWith> {
  return checkWith(definition => {
    const card: BlockCard = { name: 'company-chart', level: 'atom', kind: 'coded', purpose: 'A chart registered by a test.', targets: { web: 'chart.ts' }, control: 'div', file: '../company/chart.json' } as BlockCard;
    (definition as Mutable<Definition>).entries['company-chart'] = structuredClone(card) as Mutable<BlockCard>;
    (definition as Mutable<Definition>).sources['company-chart'] = { web: `import { IrBlock } from '@inregister/web/block';\nexport class IrCompanyChart extends IrBlock {\n  protected override update(): void {\n    const box = this.inner('div');\n${body}\n  }\n}\n` };
  });
}

describe("a site's own atom takes its looks from brand settings (IR716, #295)", () => {
  test('a length typed into a look utility is named, with the step to use', () => {
    const problems = chart(`    box.className = 'ir:h-[0.75rem] ir:rounded-[2px] ir:w-[12rem] ir:text-[1.75rem] ir:tracking-[0.14em]';`);
    expect(codes(problems)).toEqual(['IR716']);
    const [one] = problems;
    expect(one?.severity).toBe('warning');
    expect(one?.message).toBe('The web code for "company-chart" types looks in: ir:h-[0.75rem], ir:rounded-[2px], ir:w-[12rem], ir:text-[1.75rem], ir:tracking-[0.14em]. A brand cannot change them.');
    expect(one?.where).toBe('../company/chart.json: targets.web');
    for (const named of ['ir:h-ir-3', 'ir:rounded-ir-control', 'ir:text-ir-size-heading', 'ir:tracking-wide']) expect(one?.fix).toContain(named);
  });

  test('a mix with a typed share, and a look set on the style, are named too', () => {
    expect(typedLooks(`box.style.background = 'color-mix(in oklab, var(--color-accent) 40%, transparent)';`)).toEqual(['color-mix(... 40% ...)']);
    expect(typedLooks(`box.style.borderRadius = '2px'; box.style.setProperty('padding-inline', '0.5rem');`)).toEqual(['borderRadius: 2px', 'padding-inline: 0.5rem']);
  });

  test('geometry stays allowed: a view box, plot margins, shares of the box, grid tracks, moves, and lengths that read a setting', () => {
    expect(typedLooks([
      `svg.setAttribute('viewBox', '0 0 320 120');`,
      `const MARGIN = { top: 8, left: 24 };`,
      `bar.style.height = \`\${share}%\`;`,
      `bar.className = 'ir:w-[18%] ir:inset-[18%] ir:grid-cols-[5.5em_1fr] ir:translate-y-[0.4em] ir:gap-[2.2%] ir:aspect-[4/3]';`,
      `rule.className = 'ir:h-[calc(var(--rule-width)*3)] ir:py-[calc(var(--space-5)*2.5)] ir:border-[length:var(--rule-width)]';`,
      `box.style.color = 'color-mix(in oklab, var(--color-accent) var(--wash), transparent)';`,
    ].join('\n'))).toEqual([]);
  });
});

describe("a site's own atom writes only classes a stylesheet makes (IR717, #295)", () => {
  test('a utility without ir: is named, with the prefixed one to write', () => {
    const problems = chart(`    box.className = 'ir:flex overflow-visible';\n    box.classList.add('md:grid', 'ir-tone-muted');`);
    expect(codes(problems)).toEqual(['IR717']);
    expect(problems[0]?.severity).toBe('warning');
    expect(problems[0]?.message).toBe('The web code for "company-chart" writes the classes overflow-visible, md:grid, which no stylesheet makes: a registered atom\'s classes are built with the product\'s stylesheet, where every utility starts with ir:.');
    expect(problems[0]?.fix).toBe('Write ir:overflow-visible, ir:md:grid.');
  });

  test('a class of its own the stylesheet writes, a prefixed utility, and a word that is not a class pass', () => {
    expect(unmadeClasses(`box.className = 'ir:flex ir-type-heading ir:md:grid';\nbox.style.display = 'block';\nbox.setAttribute('hidden', '');`)).toEqual([]);
  });
});

describe('what the rules do not read', () => {
  test("the product's own atoms are held by their own tests, and the sample passes", () => {
    expect(codes(checkWith(() => undefined)).filter(code => code === 'IR716' || code === 'IR717')).toEqual([]);
    expect(SAMPLE.entries['wordmark']?.file).toBe('../registered/wordmark.json');
  });
});
