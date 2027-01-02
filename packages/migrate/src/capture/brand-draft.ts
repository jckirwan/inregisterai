/**
 * Writes a draft definition holding one brand built from a capture, runs the check on it, and takes back any
 * measured value the check refuses. The check is the only rulebook: nothing here knows a floor or a code.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { check } from '../../../check/src/index.ts';
import type { Problem } from '../../../check/src/index.ts';
import { rampPixels } from '../../../check/src/scales.ts';
import { loadDefinition, parseTokens, resolveToken, stepSetting } from '../../../definition/src/index.ts';
import type { Definition, Scale, ScaleFile } from '../../../definition/src/index.ts';
import { libraryFolder } from '../project.ts';
import type { ButtonKinds } from './buttons.ts';
import { firstFamilyOf, fitBrand } from './fit.ts';
import type { FontDraft, How, Setting } from './fit.ts';
import { planSteps } from './steps.ts';
import type { AddedStep, Gap, Held } from './steps.ts';
import { hsl } from './styles.ts';
import type { StylesFile } from './styles.ts';
import type { TapFit } from './tap.ts';
import { wordsInRem } from '../words-in-rem.ts';

/** The repository's own sample definition: the base brands a draft starts from when no other is named. */
export const SAMPLE_DEFINITION = resolve(import.meta.dir, '..', '..', '..', '..', 'definition');

export interface Reverted {
  readonly name: string;
  /** The value that was measured, and refused. */
  readonly value: string;
  /** What it went back to: the base brand's value, or the setting's default when it is optional. */
  readonly now: string;
  readonly problem: string;
}

/** A step moved so a scale whose steps must grow still grows, because a measured value landed under a step before it. */
export interface Ordered {
  readonly name: string;
  readonly scale: string;
  /** What it was before the move. */
  readonly was: string;
  readonly now: string;
  /** `moved` when a step the site did not set was moved to fit; `taken back` when a measured value gave way. */
  readonly how: 'moved' | 'taken back';
  readonly why: string;
}

export interface BrandDraft {
  readonly out: string;
  readonly baseBrand: string;
  readonly base: string;
  readonly library?: string;
  readonly settings: readonly Setting[];
  readonly reverted: readonly Reverted[];
  /** Steps moved, or measured values taken back, so every scale whose steps must grow still grows. */
  readonly ordered: readonly Ordered[];
  readonly fonts: readonly FontDraft[];
  readonly problems: readonly Problem[];
  /** Steps written into the draft's scales and set in its brand, so a rebuild names a step, never a value. */
  readonly added: readonly AddedStep[];
  /** Values a setting holds within the tolerance, though written a little differently. */
  readonly near: readonly Held[];
  /** Values that fit no scale, or that the check refused as a step, each with the nearest setting. */
  readonly gaps: readonly Gap[];
  readonly buttons: ButtonKinds;
  readonly tap?: TapFit;
  readonly notes: readonly string[];
}

export interface BrandDraftOptions {
  readonly out: string;
  readonly styles: StylesFile;
  readonly fontsLoaded: ReadonlySet<string>;
  /** A definition folder whose brands a draft may start from. Default: the repository's sample definition. */
  readonly base?: string;
  /** A released library to build the draft on: a release folder, or its `library/` folder. */
  readonly libraryRelease?: string;
  readonly name?: string;
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
function write(file: string, text: string): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** The settings the check must not give up first: the colours every other one is measured against. */
const CENTRAL = ['--color-surface', '--color-text', '--font-body', '--text-body', '--color-action'];

function surfaceOf(styles: StylesFile): string {
  const page = [...styles.colours.background].filter(v => (v.in.page ?? 0) > 0).sort((a, b) => (b.in.page ?? 0) - (a.in.page ?? 0))[0];
  return page?.value ?? '#ffffff';
}

/** The base brand whose page colour is nearest in lightness to the site's, so a dark site starts from a dark brand. */
function pickBase(base: string, surface: string): { id: string; tokens: Record<string, string>; optional: Set<string> } {
  const definition = loadDefinition(base);
  const light = hsl(surface)?.lightness ?? 1;
  const ids = [...definition.manifest.brands];
  const lightness = (id: string): number => {
    const value = resolveToken('--color-surface', definition.brands[id] ?? {}, definition.sharedTokens);
    return value === undefined ? 1 : (hsl(value)?.lightness ?? 1);
  };
  const id = ids.sort((a, b) => Math.abs(lightness(a) - light) - Math.abs(lightness(b) - light))[0];
  if (id === undefined) throw new Error(`The base definition at ${base} has no brands.`);
  const tokens = parseTokens(readFileSync(join(base, 'brands', `${id}.css`), 'utf8')).tokens;
  return { id, tokens, optional: new Set(Object.keys(definition.optionalSettings)) };
}

const GROUPS: readonly [How, string][] = [
  ['added', 'Steps added to a scale, or given a value the site uses. capture.md lists each with where it is used.'],
  ['measured', 'Measured on the site.'],
  ['follows', 'Follow another setting.'],
  ['base', 'Not seen on the site: the base brand\'s values. Set each one by eye.'],
];

function brandCss(settings: ReadonlyMap<string, Setting>, palette: Readonly<Record<string, string>>, baseId: string, url: string): string {
  const lines = [`/* A brand drafted from a capture of ${url.replace(/\*\//g, '')}. See capture.md for where each value came from. */`, ''];
  const used = new Set<string>();
  const walk = (value: string): void => {
    for (const m of value.matchAll(/var\(\s*(--palette-[\w-]+)\s*\)/g)) {
      const name = m[1] as string;
      if (used.has(name)) continue;
      used.add(name);
      walk(palette[name] ?? '');
    }
  };
  for (const s of settings.values()) walk(s.value);
  if (used.size > 0) {
    lines.push(`/* Raw values from base brand "${baseId}", still named below. */`);
    for (const name of [...used].sort()) lines.push(`${name}: ${palette[name]};`);
    lines.push('');
  }
  for (const [how, title] of GROUPS) {
    const group = [...settings.values()].filter(s => s.how === how).sort((a, b) => a.name.localeCompare(b.name));
    if (group.length === 0) continue;
    lines.push(`/* ${title} */`);
    for (const s of group) lines.push(`${s.name}: ${s.value};`);
    lines.push('');
  }
  return wordsInRem(lines.join('\n'));
}

function fontJson(font: FontDraft): unknown {
  return {
    name: font.name,
    kind: 'font',
    family: font.family,
    fallback: font.fallback,
    licence: 'Not known yet. The site loads this font itself; name its licence before release.',
    loaded: 'site',
  };
}

/** Every setting of a definition's one brand and its shared settings, resolved to a plain value. */
function resolveAll(out: string): { resolved: Map<string, string>; scales: Definition['scales'] } {
  const definition = loadDefinition(out);
  const brand = definition.brands.draft ?? {};
  const resolved = new Map<string, string>();
  for (const name of Object.keys(brand)) {
    const value = resolveToken(name, brand, definition.sharedTokens);
    if (value !== undefined) resolved.set(name, value);
  }
  for (const name of Object.keys(definition.sharedTokens)) {
    const value = resolveToken(name, {}, definition.sharedTokens);
    if (value !== undefined && !resolved.has(name)) resolved.set(name, value);
  }
  return { resolved, scales: definition.scales };
}

/** Writes the draft, checks it, and takes back what the check refuses until it passes or nothing is left to take back. */
export function writeBrandDraft(options: BrandDraftOptions): BrandDraft {
  const out = resolve(options.out);
  const base = resolve(options.base ?? SAMPLE_DEFINITION);
  const library = options.libraryRelease === undefined ? undefined : libraryFolder(options.libraryRelease);
  const surface = surfaceOf(options.styles);
  const picked = pickBase(base, surface);
  if (library !== undefined) {
    const libOptional = JSON.parse(readFileSync(join(library, 'brands', 'optional.json'), 'utf8')) as Record<string, unknown>;
    for (const name of Object.keys(libOptional)) picked.optional.add(name);
  }
  const palette = Object.fromEntries(Object.entries(picked.tokens).filter(([n]) => n.startsWith('--palette-')));
  const fit = fitBrand(options.styles, picked, options.fontsLoaded);
  const settings = new Map(fit.settings);

  rmSync(out, { recursive: true, force: true });
  write(
    join(out, 'inregister.json'),
    json({
      name: options.name ?? 'Draft from a capture',
      brands: ['draft'],
      defaultBrand: 'draft',
      brandNames: { draft: 'Draft' },
      languages: ['en'],
      defaultLanguage: 'en',
      rightToLeft: [],
      targets: ['web'],
      ...(library === undefined ? {} : { library: relative(out, library) }),
    }),
  );
  write(join(out, 'words', 'en.json'), json({}));
  for (const folder of ['atoms', 'compositions', 'pages', 'brands']) mkdirSync(join(out, folder), { recursive: true });
  if (library === undefined) {
    // With no library, the base definition's shared settings, floors, defaults and scales come along, so the check holds the draft to them.
    for (const file of ['shared.css', 'floors.json', 'optional.json', 'scales.json']) {
      const from = join(base, 'brands', file);
      if (existsSync(from)) copyFileSync(from, join(out, 'brands', file));
    }
  }
  // The scales the draft starts from: the base's, or none of its own when the library holds them.
  const scalesFile = join(out, 'brands', 'scales.json');
  const startScales: ScaleFile = existsSync(scalesFile) ? (JSON.parse(readFileSync(scalesFile, 'utf8')) as ScaleFile) : { scales: {} };
  let added: AddedStep[] = [];
  /**
   * Writes the draft's own scales: the steps it starts from with the added ones placed by size. A scale the draft holds
   * itself (no library) has each step put in its place; a scale the library holds is told where with `after` (0042).
   * Steps placed after the same step keep the order they are added in, which is smallest first.
   */
  const writeScales = (): void => {
    const own: Record<string, Scale | { steps: (string | number)[]; after?: Record<string, string | number> }> = { ...startScales.scales };
    const same = (a: string | number, b: string | number | undefined): boolean => String(a) === String(b);
    for (const step of added.filter(a => a.how === 'added')) {
      const earlier = own[step.scale];
      const mine = new Set(added.filter(a => a.scale === step.scale).map(a => String(a.step)));
      if (earlier !== undefined && startScales.scales[step.scale] !== undefined) {
        const steps = [...earlier.steps];
        const at = step.after === undefined ? -1 : steps.findIndex(s => same(s, step.after));
        if (at === -1) steps.push(step.step);
        else {
          let place = at + 1;
          while (place < steps.length && mine.has(String(steps[place]))) place += 1;
          steps.splice(place, 0, step.step);
        }
        own[step.scale] = { ...earlier, steps };
        continue;
      }
      const after = step.after === undefined ? {} : { [String(step.step)]: step.after };
      own[step.scale] = earlier === undefined ? { steps: [step.step], ...(step.after === undefined ? {} : { after }) } : { ...earlier, steps: [...earlier.steps, step.step], after: { ...('after' in earlier ? earlier.after : {}), ...after } };
    }
    if (Object.keys(own).length === 0) rmSync(scalesFile, { force: true });
    else write(scalesFile, json({ ...startScales, scales: own }));
  };

  const writeFonts = (): FontDraft[] => {
    rmSync(join(out, 'assets'), { recursive: true, force: true });
    const families = new Set([...settings.values()].filter(s => s.name.startsWith('--font-') && s.how === 'measured').map(s => firstFamilyOf(s.value)));
    const fonts = fit.fonts.filter(f => families.has(f.family));
    for (const f of fonts) if (f.loadedBySite && f.refused === undefined) write(join(out, 'assets', `${f.name}.json`), json(fontJson(f)));
    return fonts;
  };
  const writeBrand = (): void => write(join(out, 'brands', 'draft.css'), brandCss(settings, palette, picked.id, options.styles.url));

  // Every value with no setting that belongs to a scale becomes a step: written into the scales and set in the brand.
  writeBrand();
  const slot = (name: string): 'mine' | 'free' | 'fixed' => {
    const s = settings.get(name);
    if (s !== undefined && (s.how === 'measured' || s.how === 'added')) return 'mine';
    return s !== undefined || picked.optional.has(name) ? 'free' : 'fixed';
  };
  const first = resolveAll(out);
  added = [...planSteps({ styles: options.styles, resolved: first.resolved, scales: first.scales, slot, mode: 'propose' }).added];
  for (const a of added) {
    const said = `${a.count} use${a.count === 1 ? '' : 's'}${a.members.length > 1 ? `, with ${a.members.slice(1).map(m => m.value).join(', ')} folded in` : ''}`;
    settings.set(a.setting, {
      name: a.setting,
      value: a.value,
      how: 'added',
      from: a.how === 'added' ? `a ${a.category} the site uses that no step held, added as step ${a.step} of the ${a.scale} scale (${said})` : `a ${a.category} the site uses that no step held, set on step ${a.step} of the ${a.scale} scale, which the site gave no value (${said})`,
    });
  }
  writeScales();

  // A measured value can land under a step before it on a scale whose steps must grow: a 24px tap size under the base
  // brand's 32px compact control, say. The step the site did not set moves to fit; when the site set both, the later
  // value gives way. Each move is kept, with the reason, for capture.md.
  const ordered: Ordered[] = [];
  const movedHere = new Set<string>();
  const ours = (name: string): boolean => {
    const how = settings.get(name)?.how;
    return (how === 'measured' || how === 'added' || how === 'follows') && !movedHere.has(name);
  };
  const keepInOrder = (): boolean => {
    writeBrand();
    const { resolved, scales } = resolveAll(out);
    for (const [scaleName, scale] of Object.entries(scales)) {
      if (scale.ramp !== true) continue;
      let before: { step: string | number; setting: string; size: number; value: string } | undefined;
      for (const step of scale.steps) {
        const setting = stepSetting(scale, step);
        const value = resolved.get(setting);
        // Read the way the check reads a step for its order (IR510): a length, or a calc() that multiplies one. A step it
        // cannot read is skipped, and the next is held to the last one it could, as the check does.
        const size = value === undefined ? undefined : rampPixels(value);
        if (value === undefined || size === undefined) continue;
        if (before === undefined || size >= before.size) {
          before = { step, setting, size, value };
          continue;
        }
        const here = { step, setting, size, value };
        const said = `step ${here.step} of the ${scaleName} scale (${here.size}px) came out under step ${before.step} before it (${before.size}px), and the steps of this scale must not shrink`;
        const move = (it: typeof here, to: typeof here, how: Ordered['how'], why: string): void => {
          const was = settings.get(it.setting)?.value ?? it.value;
          settings.set(it.setting, { name: it.setting, value: `var(${to.setting})`, how: 'follows', from: why });
          movedHere.add(it.setting);
          ordered.push({ name: it.setting, scale: scaleName, was, now: `var(${to.setting})`, how, why });
        };
        if (ours(here.setting) && !ours(before.setting) && slot(before.setting) !== 'fixed') {
          move(before, here, 'moved', `${said}. The site sets step ${here.step} and not step ${before.step}, so step ${before.step} now follows step ${here.step}.`);
        } else if (ours(before.setting) && !ours(here.setting) && slot(here.setting) !== 'fixed') {
          move(here, before, 'moved', `${said}. The site sets step ${before.step} and not step ${here.step}, so step ${here.step} now follows step ${before.step}.`);
        } else if (slot(here.setting) !== 'fixed') {
          move(here, before, 'taken back', `${said}. The site sets both, so the later one gives way and follows step ${before.step}. Check both by eye.`);
        } else if (slot(before.setting) !== 'fixed') {
          move(before, here, 'taken back', `${said}. Step ${here.step} is set by the product, so step ${before.step} follows it. Check it by eye.`);
        } else continue;
        return true;
      }
    }
    return false;
  };

  const reverted: Reverted[] = [];
  let fonts = writeFonts();
  let problems: Problem[] = [];
  for (let round = 0; round < 160; round++) {
    for (let move = 0; move < 40 && keepInOrder(); move++);
    writeBrand();
    fonts = writeFonts();
    problems = check(loadDefinition(out));
    const errors = problems.filter(p => p.severity === 'error');
    if (errors.length === 0) break;
    let changed = false;
    for (const problem of errors) {
      const named = [...new Set(`${problem.where} ${problem.message}`.match(/--[\w-]+/g) ?? [])];
      const own = named.map(n => settings.get(n)).filter((s): s is Setting => s !== undefined && s.how !== 'base');
      const target = own.find(s => s.how === 'follows') ?? own.find(s => s.how === 'added') ?? own.sort((a, b) => CENTRAL.indexOf(a.name) - CENTRAL.indexOf(b.name)).find(s => !CENTRAL.includes(s.name)) ?? own[own.length - 1];
      if (target === undefined) continue;
      const why = `${problem.message}${problem.fix === undefined ? '' : ` ${problem.fix}`}`;
      const step = added.find(a => a.setting === target.name);
      if (step !== undefined) {
        // A step the check refuses is taken out of the scale too, and its value goes on the list of gaps.
        added = added.filter(a => a !== step);
        writeScales();
        const fallback = picked.tokens[target.name];
        if (step.how === 'filled' && fallback !== undefined && !picked.optional.has(target.name)) settings.set(target.name, { name: target.name, value: fallback, how: 'base', from: `the site's value was refused by the check; the base brand's value` });
        else settings.delete(target.name);
        reverted.push({ name: target.name, value: target.value, now: step.how === 'added' ? 'not added' : fallback !== undefined && !picked.optional.has(target.name) ? fallback : 'its default', problem: why });
        changed = true;
        break;
      }
      const fallback = picked.tokens[target.name];
      if (fallback !== undefined && !picked.optional.has(target.name)) settings.set(target.name, { name: target.name, value: fallback, how: 'base', from: `the site's value was refused by the check; the base brand's value` });
      else settings.delete(target.name);
      reverted.push({ name: target.name, value: target.value, now: fallback !== undefined && !picked.optional.has(target.name) ? fallback : 'its default', problem: why });
      changed = true;
      break;
    }
    if (!changed) break;
  }

  // What is left: values a setting holds within the tolerance, and gaps.
  const last = resolveAll(out);
  const plan = planSteps({ styles: options.styles, resolved: last.resolved, scales: last.scales, slot, mode: 'final' });
  return {
    out,
    baseBrand: picked.id,
    base,
    ...(library === undefined ? {} : { library }),
    settings: [...settings.values()].sort((a, b) => a.name.localeCompare(b.name)),
    reverted,
    ordered,
    fonts,
    problems,
    added,
    near: plan.near,
    gaps: plan.gaps,
    buttons: fit.buttons,
    ...(fit.tap === undefined ? {} : { tap: fit.tap }),
    notes: fit.notes,
  };
}
