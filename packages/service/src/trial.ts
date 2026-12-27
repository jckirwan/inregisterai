/**
 * A trial of a brand colour, at `POST /try/brand`. Off unless the registry's owner names a brand and the settings that
 * may be tried; this file names neither.
 *
 * The registry keeps nothing of a try. It runs the real check with nothing written and answers with the CSS that shows
 * the colour, and only the page that asked puts it in. No follower is sent it, and no file or store is touched.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { SIDE_NAMES, ownValue, sideOf } from '@inregister/definition';
import type { SideName } from '@inregister/definition';
import { readLimited } from './body.ts';
import { RateWindow, addressGroup, clientAddress } from './rate.ts';
import type { Registry } from './registry.ts';

export interface TrialOptions {
  /** The brand a visitor may try settings on. */
  readonly brand: string;
  /** The settings of it that may be tried, each a colour. */
  readonly settings: readonly string[];
}

const TRIAL_BODY = 2 * 1024;
const TRIAL_RATE = 30;
const TRIAL_WINDOW = 60_000;

const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Which readers of one scheme a tried colour may reach: all, those who ask for no more contrast, or none. */
type Reach = 'all' | 'plain' | 'none';

/**
 * The rules that lay the tried colours over the brand, on the asker's page only. Each name is written twice, so it wins over
 * the brand stylesheet wherever that comes. A colour a side of the brand sets itself is not tried on a reader of that side,
 * so the trial never puts a light colour on a dark page, or a paler one before a reader who asks for more contrast (0130).
 */
function trialCss(brand: string, isDefault: boolean, settings: Readonly<Record<string, string>>, sides: Readonly<Partial<Record<SideName, Readonly<Record<string, string>>>>>): string {
  const gates = [`[data-brand="${brand}"][data-brand]`, ...(isDefault ? [':root:not([data-brand]):not([data-brand])'] : [])];
  const rule = (under: string, tried: readonly (readonly [string, string])[]): string => `${gates.map(gate => `${gate}${under}`).join(',\n')} {\n${tried.map(([name, value]) => `  ${name}: ${value};\n`).join('')}}\n`;
  const sets = (side: SideName, name: string): boolean => Object.hasOwn(sides[side] ?? {}, name);
  const inLight = (name: string): Reach => (sets('more-contrast', name) ? (sides.dark === undefined ? 'none' : 'plain') : 'all');
  // A brand with no dark side looks the same for everyone, so its more contrast side is the only thing to keep clear of.
  const inDark = (name: string): Reach => (sides.dark === undefined ? (sets('more-contrast', name) ? 'none' : 'all') : sets('dark', name) ? 'none' : sets('dark.more-contrast', name) ? 'plain' : 'all');
  const tried = Object.entries(settings);
  const plain = '(not (prefers-contrast: more))';
  // What no side sets is tried on everyone, in one rule.
  const both = tried.filter(([name]) => inLight(name) === 'all' && inDark(name) === 'all');
  const rest = tried.filter(([name]) => !both.some(([one]) => one === name));
  const out = both.length === 0 ? [] : [rule('', both)];
  if (sides.dark === undefined) {
    // Only the more contrast side differs, and it is for every scheme.
    if (rest.some(([name]) => inLight(name) === 'none')) out.push(`@media screen and ${plain} {\n${rule('', rest.filter(([name]) => inLight(name) === 'none'))}}\n`);
    return out.join('');
  }
  const scheme = (own: 'light' | 'dark', reach: (name: string) => Reach): void => {
    const other = own === 'light' ? 'dark' : 'light';
    for (const step of ['all', 'plain'] as const) {
      const those = rest.filter(([name]) => reach(name) === step);
      if (those.length === 0) continue;
      const contrast = step === 'plain' ? ` and ${plain}` : '';
      out.push(`@media screen and (prefers-color-scheme: ${own})${contrast} {\n${rule(`:where(:not([data-color-scheme="${other}"], [data-color-scheme="${other}"] *))`, those)}}\n`);
      const held = rule(`:where([data-color-scheme="${own}"], [data-color-scheme="${own}"] *)`, those);
      out.push(step === 'plain' ? `@media ${plain} {\n${held}}\n` : held);
    }
  };
  scheme('light', inLight);
  scheme('dark', inDark);
  return out.join('');
}

export interface Trial {
  /** Is there anything to try? No when the brand named is not one of the definition's. */
  on(): boolean;
  /**
   * `POST` tries settings, `DELETE` is the asker putting them back. A refusal is 422 with the check's own problems. A
   * caller that reaches this through the stand-in backend (`standIn`) is answered 200 whatever happens, because a site's
   * generated client keeps nothing of a failed call, and the page needs the answer to show it.
   */
  handle(request: IncomingMessage, response: ServerResponse, standIn: boolean): Promise<void>;
}

export function createTrial(registry: Registry, options: TrialOptions, behindProxy: boolean): Trial {
  const tries = new RateWindow(TRIAL_RATE, TRIAL_WINDOW);
  const list = options.settings.join(', ');
  return {
    on: () => registry.definition.manifest.brands.includes(options.brand),
    async handle(request, response, standIn) {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' };
      const say = (status: number, body: Readonly<Record<string, unknown>>): void => {
        response.writeHead(standIn && status === 422 ? 200 : status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors });
        response.end(JSON.stringify(body));
      };
      const refuse = (status: number, message: string, fix: string, code = 'TRY'): void => say(status, { accepted: false, message, css: '', problems: [{ code, message, fix }] });
      if (request.method === 'OPTIONS') {
        response.writeHead(204, cors);
        return void response.end();
      }
      if (request.method !== 'POST' && request.method !== 'DELETE') return refuse(405, 'Only POST and DELETE are answered here.', 'Send POST to try a colour, or DELETE to put it back.');
      if (tries.over(addressGroup(clientAddress(request, behindProxy)))) return refuse(429, 'Too many tries. Wait a minute and try again.', 'At most 30 tries a minute are answered.');
      if (request.method === 'DELETE') {
        request.resume();
        return say(200, { accepted: true, message: '', css: '' });
      }
      let body: unknown;
      try {
        const text = await readLimited(request, TRIAL_BODY);
        if (text === 'too-large') return refuse(413, 'The body is too large. The most is 2 KB.', 'Send a small JSON body.');
        body = JSON.parse(text.toString('utf8'));
      } catch {
        return refuse(400, 'The body must be small JSON, such as { "settings": { "<setting>": "#2447f9" } }.', 'Send JSON of that shape.');
      }
      // The settings may be given under "settings", or as the body itself, which is how a call from a page sends its fields.
      const given = plain(body) ? (plain(body['settings']) ? body['settings'] : body) : undefined;
      const names = given === undefined ? [] : Object.keys(given);
      if (given === undefined || names.length === 0) return refuse(422, 'Give at least one setting to try.', `The settings that may be tried are ${list}.`);
      const settings: Record<string, string> = {};
      for (const name of names) {
        const value = ownValue(given, name);
        if (!options.settings.includes(name)) return refuse(422, `"${name}" cannot be tried here.`, `The settings that may be tried are ${list}.`);
        if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) return refuse(422, `"${name}" must be a colour written as #rrggbb.`, 'Send a colour such as #2447f9.');
        settings[name] = value;
      }
      // The real check, with nothing written and nobody told.
      const answer = registry.register({ brands: { [options.brand]: settings } }, { dryRun: true });
      // A side that is now weaker than the brand it strengthens (IR545) is a fault of a saved change only: the side would have to
      // change with it. A tried colour is kept off the readers of a side that sets it, and the side's own floors still count.
      const problems = answer.problems.filter(problem => problem.code !== 'IR545');
      if (!answer.accepted && (answer.problems.length === 0 || problems.some(problem => problem.severity === 'error'))) {
        const [first] = problems;
        return say(422, { accepted: false, message: first?.message ?? 'The change was refused.', css: '', problems: problems.map(({ code, message, fix }) => ({ code, message, ...(fix === undefined ? {} : { fix }) })) });
      }
      return say(200, { accepted: true, message: '', css: trialCss(options.brand, registry.definition.manifest.defaultBrand === options.brand, settings, Object.fromEntries(SIDE_NAMES.flatMap(side => { const differs = sideOf(registry.definition, options.brand, side); return differs === undefined ? [] : [[side, differs]]; }))) });
    },
  };
}
