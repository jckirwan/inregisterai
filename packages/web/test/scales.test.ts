import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, string[]>;
let seen: Seen = {};

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'scales.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

const has = (name: string, ...classes: string[]): void => {
  for (const one of classes) expect(seen[name]).toContain(one);
};
const lacks = (name: string, pattern: RegExp): void => {
  expect((seen[name] ?? []).filter(one => pattern.test(one))).toEqual([]);
};

describe('a divider and a tag take a tone', () => {
  test('a divider in a tone draws its solid line in that tone', () => {
    has('dividerTone', 'ir:ir-rule-tone', 'ir-tone-accent');
    lacks('dividerTone', /^ir:ir-rule$/);
    has('dividerDefault', 'ir:ir-rule');
    lacks('dividerDefault', /^ir-tone-/);
  });

  test('a gradient line keeps the rule gradient, and a typed-in colour draws nothing', () => {
    has('dividerGradientTone', 'ir:ir-rule-gradient');
    lacks('dividerGradientTone', /^ir-tone-/);
    has('dividerTyped', 'ir:ir-rule');
    lacks('dividerTyped', /^ir-tone-|#/);
  });

  test('a dashed line is cut into dashes, in the line colour or a tone, and code takes a weight', () => {
    has('dividerDashed', 'ir:ir-rule-dashed');
    has('dividerDashedTone', 'ir:ir-rule-tone-dashed', 'ir-tone-accent');
    has('codeWeight', 'ir-weight-bold');
  });

  test('an overlapping row keeps one line with no room between, each item pulled over the one before (0101)', () => {
    has('rowOverlap', 'ir-overlap-3', 'ir:flex-nowrap', 'ir:gap-0', 'ir:[&>*+*]:-ms-(--ir-overlap)');
    lacks('rowOverlap', /^ir:(gap-ir-\d|flex-wrap)$/);
  });

  test('a tag in a tone draws its words and edge in the tone, with no fill', () => {
    has('tagTone', 'ir:ir-frame-badge-tone', 'ir-tone-accent');
    lacks('tagTone', /^ir:(bg-ir-badge-surface|text-ir-badge-ink|ir-frame-badge)$/);
    has('tagDefault', 'ir:bg-ir-badge-surface', 'ir:text-ir-badge-ink');
  });

  test('a fill brings its own words colour, so a tone with a fill counts for nothing', () => {
    has('tagFillAndTone', 'ir-fill-data-2', 'ir:bg-ir-badge-surface');
    lacks('tagFillAndTone', /^ir-tone-|^ir:ir-frame-badge-tone$/);
  });
});

describe('the section rhythm (#296)', () => {
  test('a stack with the sections look takes its room from the brand, and no gap step', () => {
    has('stackSections', 'ir:gap-(--section-gap)', 'ir:[&>ir-heading+*]:mt-[calc(var(--section-heading-gap)-var(--section-gap))]');
    lacks('stackSections', /^ir-gap-/);
    has('stackDefault', 'ir-gap-3');
  });
});

describe('a step a site adds in the middle of a scale', () => {
  test('a step named from the one it follows is drawn as its class, and a typed-in length is not', () => {
    has('stepAfter', 'ir-gap-4-half');
    lacks('stepAfterTyped', /4px/);
  });
});

describe('blocks take a step, and write a class for it', () => {
  test('a stack takes a gap and padding steps', () => {
    has('stack', 'ir-gap-6', 'ir-padding-4', 'ir-paddinginline-2');
    lacks('stack', /^ir-paddingblock/);
  });

  test('a stack with nothing set has the middle gap and no padding', () => {
    has('stackDefault', 'ir-gap-3');
    lacks('stackDefault', /^ir-padding/);
  });

  test('an old name still draws as its step', () => {
    has('stackOld', 'ir-gap-5');
  });

  test('a typed-in value draws nothing at all', () => {
    has('stackTyped', 'ir-gap-3');
    lacks('stackTyped', /padding|20px|var/);
  });

  test('a row takes its own gap, and keeps its own when none is given', () => {
    has('row', 'ir-gap-5', 'ir-paddingblock-1');
    lacks('row', /^ir:gap-/);
    expect(seen['rowDefault']?.some(one => one.startsWith('ir:gap-'))).toBe(true);
  });

  test('columns take a gap, and step 0 means none', () => {
    has('columns', 'ir-gap-0');
    lacks('columns', /^ir:gap-ir/);
    has('columnsDefault', 'ir:gap-ir-4');
  });

  test('a card takes a gap and padding', () => {
    has('card', 'ir-gap-1', 'ir-padding-6');
    has('cardDefault', 'ir:gap-ir-3');
  });

  test('a container takes inline padding', () => {
    has('container', 'ir-paddinginline-3');
  });

  test('a spacer fills, takes a step, or reads an old name', () => {
    has('spacerFill', 'ir:grow');
    has('spacerStep', 'ir-box-7');
    has('spacerOld', 'ir-box-2');
  });

  test('text takes a step of size, weight, face and tone, and the fixed settings', () => {
    has('text', 'ir-size-lede', 'ir-weight-bold', 'ir-face-display', 'ir-tone-action', 'ir:text-center', 'ir:ir-clamp-3', 'ir:tabular-nums', 'ir:leading-snug');
    lacks('text', /^ir:text-ir-/);
  });

  test('text with nothing set keeps its own size and tone', () => {
    has('textDefault', 'ir:text-ir-size-body', 'ir:text-ir-ink');
    lacks('textDefault', /^ir-(size|weight|face|tone)|^ir:ir-clamp/);
  });

  test('rich-text and list take a step of the size scale, and are body size when none is given (0030)', () => {
    has('richText', 'ir-size-lede');
    lacks('richText', /^ir:text-ir-size/);
    has('richTextDefault', 'ir:text-ir-size-body');
    has('list', 'ir-size-small');
    lacks('list', /^ir:text-ir-size/);
    has('listDefault', 'ir:text-ir-size-body');
    has('listTyped', 'ir:text-ir-size-body');
    lacks('listTyped', /12px|^ir-size/);
  });

  test('the old tone name body draws as text, and truncate is one line', () => {
    has('textOldTone', 'ir-tone-text');
    has('textTruncate', 'ir:ir-clamp-1');
  });

  test('a typed-in size or tone draws nothing', () => {
    lacks('textTyped', /18px|url|^ir-(size|tone)/);
    has('textTyped', 'ir:text-ir-size-body', 'ir:text-ir-ink');
  });

  test('a heading takes a step, and the old display switch still draws display', () => {
    has('heading', 'ir-size-figure', 'ir-tone-danger');
    lacks('heading', /^ir:text-ir-size-heading/);
    expect(seen['headingDisplayFlag']).toContain('ir:[text-wrap:var(--display-wrap)]');
    // At display size every rank draws at the brand's display size, not a share of it (#135).
    for (const rank of ['1', '2', '3', '4']) expect(seen[`headingDisplay${rank}`]).toContain('ir:text-[length:var(--display-size)]');
    expect(seen['headingDefault']).toContain('ir:text-ir-size-heading');
  });

  test('an amount lines its numbers up unless asked not to', () => {
    has('amount', 'ir:tabular-nums', 'ir-size-figure');
    lacks('amountProportional', /tabular/);
  });

  test('a link keeps its underline whatever its tone', () => {
    has('link', 'ir:underline', 'ir-tone-action', 'ir-weight-bold');
  });

  test('a field label takes steps and drops its own size and weight for them', () => {
    has('fieldLabel', 'ir-size-body', 'ir-weight-heavy');
    lacks('fieldLabel', /^ir:(font-medium|text-ir-size-small)/);
  });

  test('a badge takes a data fill and brings its own text colour with it', () => {
    has('badge', 'ir-fill-data-2');
    lacks('badgeDefault', /^ir-fill/);
  });

  test('a dot takes a fill and a bar takes a bar colour', () => {
    has('dot', 'ir-fill-data-5');
    has('bar', 'ir-bar-data-7');
    lacks('barDefault', /^ir-bar-/);
  });

  test('text takes a leading and a tracking step, and a case from the fixed list', () => {
    has('textType', 'ir-leading-loose', 'ir-tracking-wider', 'ir-case-upper');
    lacks('textTypeTyped', /^ir-(leading|tracking|case)-|24px|0\.1em/);
  });

  test('a rank 1 heading may be drawn at body size and keeps its real h1', () => {
    has('headingSmallTitle', 'ir:ir-type-heading-1', 'ir-size-body', 'ir-leading-normal', 'ir-case-title', 'ir-tracking-wide');
    lacks('headingSmallTitle', /^ir:(leading-tight|text-\[length)/);
  });

  test('each heading rank reads its own case and letter spacing', () => {
    has('headingRank4', 'ir:ir-type-heading-4', 'ir:leading-tight');
    lacks('headingRank4', /^ir-case-/);
  });

  test('a link and a button take case and tracking', () => {
    has('linkType', 'ir-case-upper', 'ir-tracking-wide', 'ir:underline');
    has('buttonType', 'ir-case-lower', 'ir-tracking-tight');
  });

  test('a text button has no edge and no side padding, and is only as wide as its words', () => {
    has('buttonText', 'ir-emphasis-text', 'ir-quiet', 'ir:min-h-ir-tap');
    lacks('buttonText', /^ir:(px-|w-full)/);
    has('buttonTextBlock', 'ir:inline-block');
  });

  test('a field group puts its steps on the drawn set', () => {
    has('fieldGroup', 'ir-gap-2', 'ir-padding-5');
    lacks('fieldGroup', /^ir:p-ir/);
    has('fieldGroupDefault', 'ir:gap-ir-3', 'ir:p-ir-4');
  });
});
