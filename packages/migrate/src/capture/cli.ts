/** The `capture` command. Loaded only when it is asked for, so `draft`, `fix` and `verify` never load a browser. */
import { ProjectError } from '../project.ts';
import { runCapture } from './run.ts';

export const CAPTURE_USAGE =
  '  migrate capture <url> [--routes / /about ...] [--widths 390,1440 ...] [--out <folder>] [--library-release <folder>] [--base <definition>] [--name <text>]';

/** Reads the arguments. `--routes` and `--widths` take every value up to the next flag; widths may also be split by commas. */
export function captureArgs(args: readonly string[]): { url?: string; routes: string[]; widths: number[]; one: Map<string, string>; bad?: string } {
  const routes: string[] = [];
  const widths: number[] = [];
  const one = new Map<string, string>();
  let url: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg === '--routes' || arg === '--widths') {
      let taken = 0;
      while (i + 1 < args.length && !(args[i + 1] as string).startsWith('--')) {
        const value = args[++i] as string;
        taken++;
        if (arg === '--routes') routes.push(value.startsWith('/') ? value : `/${value}`);
        else
          for (const part of value.split(',').filter(p => p.trim() !== '')) {
            const n = Number(part);
            if (!Number.isInteger(n) || n < 200 || n > 4000) return { routes, widths, one, bad: `A width is a whole number of pixels from 200 to 4000, not "${part}".` };
            widths.push(n);
          }
      }
      if (taken === 0) return { routes, widths, one, bad: `${arg} needs at least one value.` };
    } else if (arg.startsWith('--')) {
      const value = args[++i];
      if (value === undefined) return { routes, widths, one, bad: `${arg} needs a value.` };
      one.set(arg, value);
    } else if (url === undefined) url = arg;
    else return { routes, widths, one, bad: `Only one address may be given, not "${arg}" as well.` };
  }
  return { ...(url === undefined ? {} : { url }), routes, widths, one };
}

export async function captureCommand(args: readonly string[], fail: (message: string) => never): Promise<void> {
  const parsed = captureArgs(args);
  if (parsed.bad !== undefined) fail(parsed.bad);
  if (parsed.url === undefined) fail(`Usage:\n${CAPTURE_USAGE}`);
  let address: URL;
  try {
    address = new URL(parsed.url);
  } catch {
    fail(`"${parsed.url}" is not an address. Give the running site's address, such as http://localhost:3000.`);
  }
  if (address.protocol !== 'http:' && address.protocol !== 'https:') fail('Give an http or https address.');
  const known = ['--out', '--library-release', '--base', '--name'];
  for (const flag of parsed.one.keys()) if (!known.includes(flag)) fail(`${flag} is not an option of capture.\nUsage:\n${CAPTURE_USAGE}`);
  const get = (flag: string): string | undefined => parsed.one.get(flag);
  try {
    const base = get('--base');
    const library = get('--library-release');
    const name = get('--name');
    const result = await runCapture({
      url: address.toString(),
      routes: parsed.routes,
      widths: parsed.widths,
      out: get('--out') ?? 'capture',
      ...(base === undefined ? {} : { base }),
      ...(library === undefined ? {} : { libraryRelease: library }),
      ...(name === undefined ? {} : { name }),
    });
    const pages = result.sections.routes.flatMap(r => r.widths);
    const sectionCount = pages.reduce((n, p) => n + p.sections.length, 0);
    const repeated = pages.reduce((n, p) => n + p.sections.reduce((m, s) => m + s.repeated.length, 0), 0);
    const s = result.styles;
    const values = s.colours.text.length + s.colours.background.length + s.colours.border.length;
    const errors = result.brand.problems.filter(p => p.severity === 'error').length;
    const warnings = result.brand.problems.length - errors;
    const by = (how: string): number => result.brand.settings.filter(x => x.how === how).length;
    console.log(`Captured ${result.sections.routes.length} routes at ${s.widths.join(', ')}px into ${result.out}.`);
    console.log(`  ${sectionCount} sections over ${pages.length} screenshots, with ${repeated} repeated patterns.`);
    console.log(
      `  Styles: ${values} colour values (${s.colours.scale.neutrals.length} neutrals, ${s.colours.scale.hues.length} hues), ${s.type.families.length} font families, ${s.type.sizes.length} font sizes, ${s.space.scale.steps.length + s.space.scale.offScale.length} space lengths (unit ${s.space.scale.unit ?? 'none'}), ${s.radius.values.length} radii, ${s.shadows.length} shadows, ${s.maxWidths.length} max widths, ${s.states.length} hover or focus looks.`,
    );
    console.log(`  Brand draft from base brand "${result.brand.baseBrand}": ${by('measured')} settings measured, ${by('follows')} follow another, ${by('base')} not seen on the site, ${result.brand.reverted.length} refused by the check.`);
    console.log(`  The check on the draft: ${errors} errors, ${warnings} warnings.`);
    const added = result.brand.added;
    const byScale = [...new Set(added.map(a => a.scale))].map(scale => `${scale} ${added.filter(a => a.scale === scale).map(a => a.step).join(', ')}`);
    console.log(`  ${added.length} steps added to the scales${byScale.length === 0 ? '' : ` (${byScale.join('; ')})`}. ${result.brand.gaps.length} values fit no scale and are listed as gaps.`);
    const kinds = result.brand.buttons;
    console.log(`  Buttons: ${kinds.kinds.map(k => `${k.count} ${k.kind}`).join(', ')}, ${kinds.unclassified.length} not classified.`);
    const tap = result.brand.tap;
    if (tap !== undefined) console.log(`  Tap size ${result.brand.settings.find(x => x.name === '--tap-min')?.value ?? `${tap.value}px`}, with ${tap.exceptions.length} smaller controls listed as exceptions.`);
    console.log(`  See ${result.out}/capture.md, then section-map.md.`);
    if (errors > 0) process.exitCode = 1;
  } catch (error) {
    if (error instanceof ProjectError) fail(error.message);
    if (error instanceof Error && /Executable doesn't exist|browserType\.launch/.test(error.message)) fail('Chromium is not installed. Run: bunx playwright install chromium');
    throw error;
  }
}
