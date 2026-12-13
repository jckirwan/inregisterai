/**
 * A first plan for a rebuild: for each section of each route, the blocks that may draw it. Each block is suggested from
 * what the section holds (a banner, a row of cards, a form) and kept only when `find` on the released list knows it, so
 * a block the release does not carry is never suggested. Compositions are found by the section's own heading. These
 * are suggestions in a markdown file. Nothing here is written as a definition, so the check has nothing to refuse.
 * Pure: it reads sections.json and a shared list.
 */
import { find } from '../../../generate/src/find.ts';
import type { SharedList } from '../../../generate/src/find.ts';
import type { Section } from './page.ts';
import type { SectionsFile } from './run.ts';

export interface Suggestion {
  readonly block: string;
  readonly kind: 'coded' | 'composition';
  /** Why it is suggested, in plain words. */
  readonly why: string;
}

export interface SectionPlan {
  readonly index: number;
  readonly selector: string;
  /** What the section is, such as `banner` or `band in main`. */
  readonly what: string;
  /** What it holds, in a few words. */
  readonly holds: string;
  readonly blocks: readonly Suggestion[];
}

export interface RoutePlan {
  readonly route: string;
  readonly width: number;
  readonly screenshot: string;
  readonly sections: readonly SectionPlan[];
}

/** At most this many blocks are suggested for one section, so the plan stays short. */
const MOST = 6;
const TYPED = new Set(['input:text', 'input:email', 'input:password', 'input:search', 'input:url', 'input:tel', 'input:number']);
const FIELD_BLOCK: Readonly<Record<string, string>> = { select: 'select', textarea: 'text-area', 'input:checkbox': 'checkbox', 'input:radio': 'radio', 'input:range': 'slider', 'input:date': 'date-field', 'input:file': 'file-field' };
const LANDMARK_BLOCK: Readonly<Record<string, { block: string; why: string }>> = {
  navigation: { block: 'region', why: 'a navigation landmark' },
  contentinfo: { block: 'region', why: 'the footer landmark' },
  complementary: { block: 'region', why: 'a side landmark' },
  search: { block: 'region', why: 'a search landmark' },
  dialog: { block: 'dialog', why: 'it opens over the page as a dialog' },
  alertdialog: { block: 'dialog', why: 'it opens over the page as a dialog' },
};

const cut = (text: string, n = 40): string => (text.length > n ? `${text.slice(0, n - 3)}...` : text);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const hasPart = (shape: string, parts: RegExp): boolean => parts.test(shape.replace(/^[^(]*/, ''));
/** Words too common in a composition's name to say a heading names it. */
const COMMON = new Set(['page', 'shell', 'list', 'card', 'form', 'panel', 'row', 'step', 'table', 'example', 'note', 'state']);
const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(w => w !== '');

/** The blocks a section's parts point at, before `find` confirms them. */
function wanted(s: Section): { block: string; why: string }[] {
  const out: { block: string; why: string }[] = [];
  const role = s.role ?? '';
  if (role === 'banner') out.push({ block: 'navbar', why: `the banner across the top, with ${plural(s.linkCount, 'link')}` });
  else if (LANDMARK_BLOCK[role] !== undefined) out.push(LANDMARK_BLOCK[role] as { block: string; why: string });
  if (s.headings.some(h => h.level === 1)) out.push({ block: 'heading', why: 'the page title, rank 1' });
  else if (s.headings.length > 0) out.push({ block: 'heading', why: `${plural(s.headings.length, 'heading')}, first "${cut(s.headings[0]?.text ?? '', 30)}"` });
  const groups = s.repeated.filter(r => r.count >= 2);
  for (const r of groups) {
    const linksOnly = /^li\(a\)$/.test(r.shape) || /^a(\(|$)/.test(r.shape);
    if (linksOnly) {
      if (role !== 'banner') out.push({ block: 'list', why: `${r.count} links in a row or list` });
      continue;
    }
    if (/^button(\(|$)/.test(r.shape)) {
      out.push({ block: 'row', why: `${r.count} buttons side by side` });
      continue;
    }
    if (hasPart(r.shape, /\b(h[2-6]|img|picture|p)\b/)) {
      const side = r.box.width >= r.box.height * 1.5;
      out.push({ block: 'card', why: `${r.count} x \`${r.shape}\`, one card each` });
      out.push(side ? { block: 'columns', why: `the ${r.count} items sit side by side` } : { block: 'stack', why: `the ${r.count} items sit one under another` });
    } else out.push({ block: 'list', why: `${r.count} x \`${r.shape}\`` });
  }
  const fields = s.controls.filter(c => c.kind !== 'button');
  if (fields.length > 0) out.push({ block: 'form', why: `${plural(fields.length, 'field')}` });
  if (fields.some(f => TYPED.has(f.kind))) out.push({ block: 'text-field', why: `a field to type in, "${cut(fields.find(f => TYPED.has(f.kind))?.label ?? '', 24)}"` });
  for (const f of fields) {
    const block = FIELD_BLOCK[f.kind];
    if (block !== undefined) out.push({ block, why: `a ${f.kind.replace('input:', '')} field` });
  }
  const buttons = s.controls.filter(c => c.kind === 'button');
  if (buttons.length > 0) out.push({ block: 'button', why: `${plural(buttons.length, 'button')}, first "${cut(buttons[0]?.label ?? '', 24)}"` });
  const listed = s.repeated.some(r => r.count >= 2 && /^(li\(a\)|a(\(|$))/.test(r.shape));
  if (role !== 'banner' && !listed && s.linkCount > 0 && s.linkCount <= 3 && groups.length === 0) out.push({ block: 'link', why: `${plural(s.linkCount, 'link')}, first "${cut(s.links[0]?.text ?? '', 24)}"` });
  const big = s.images.find(i => i.kind !== 'svg' && i.width >= s.box.width * 0.4);
  if (big !== undefined) out.push({ block: 'image', why: `a picture ${Math.round(big.width)}px wide` });
  if (out.length === 0 && s.text.trim() !== '') out.push({ block: 'text', why: 'words and nothing else' });
  return out;
}

function describe(s: Section): { what: string; holds: string } {
  const what = s.role !== undefined ? `${s.role}${s.name === undefined ? '' : ` "${cut(s.name, 24)}"`}` : `band${s.inside === 'main' ? ' in main' : ''}`;
  const parts: string[] = [];
  const first = s.headings[0];
  if (first !== undefined) parts.push(`h${first.level} "${cut(first.text, 30)}"`);
  for (const r of s.repeated.filter(x => x.count >= 2)) parts.push(`${r.count} x \`${r.shape}\``);
  const fields = s.controls.filter(c => c.kind !== 'button').length;
  if (fields > 0) parts.push(plural(fields, 'field'));
  const buttons = s.controls.length - fields;
  if (buttons > 0) parts.push(plural(buttons, 'button'));
  if (s.linkCount > 0 && !s.repeated.some(r => /^li\(a\)$/.test(r.shape))) parts.push(plural(s.linkCount, 'link'));
  const pictures = s.images.filter(i => i.kind !== 'svg').length;
  if (pictures > 0) parts.push(plural(pictures, 'picture'));
  return { what: `${what}${s.position === undefined ? '' : `, ${s.position}`}`, holds: parts.join(', ') || 'words' };
}

/** Plans every route at its widest width: the width a rebuild starts from. */
export function sectionMap(sections: SectionsFile, list: SharedList): RoutePlan[] {
  const known = (block: string): boolean => find(list, block).found.some(f => f.name === block);
  return sections.routes.flatMap(route => {
    const widest = [...route.widths].sort((a, b) => b.width - a.width)[0];
    if (widest === undefined) return [];
    return [
      {
        route: route.route,
        width: widest.width,
        screenshot: widest.screenshot,
        sections: widest.sections.map((s, i) => {
          const blocks: Suggestion[] = [];
          const add = (block: string, kind: Suggestion['kind'], why: string): void => {
            if (blocks.length >= MOST || blocks.some(b => b.block === block)) return;
            blocks.push({ block, kind, why });
          };
          // A composition a word of the section's heading or name names: a whole section, ready made. Pages are not
          // sections, and a common word such as "page" or "card" names nothing.
          const title = [s.name ?? '', s.headings[0]?.text ?? ''].join(' ').trim();
          for (const word of new Set(wordsOf(title).filter(w => w.length >= 4 && !COMMON.has(w)))) {
            for (const f of find(list, word).found) {
              if (f.kind !== 'composition' || f.level === 'page' || f.matched === 'purpose') continue;
              if ([f.name, ...f.aliases].some(name => wordsOf(name).includes(word))) add(f.name, 'composition', `its heading "${cut(title, 30)}" names it`);
            }
          }
          for (const w of wanted(s)) if (known(w.block)) add(w.block, 'coded', w.why);
          return { index: i + 1, selector: s.selector, ...describe(s), blocks };
        }),
      },
    ];
  });
}

const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** section-map.md: one table per route, a line per section. */
export function sectionMapReport(plans: readonly RoutePlan[], source: string): string {
  const lines = [
    '# Section map: a first plan',
    '',
    `Suggestions only. Each block is suggested from what the section holds, and kept only when \`find\` on ${source} knows it. Check each against the screenshot, then run \`find\` and \`get\` for its settings. Nothing here is written into \`brand/\`.`,
    '',
  ];
  for (const plan of plans) {
    lines.push(`## \`${plan.route}\` at ${plan.width}px (${plan.screenshot})`, '', '| # | Section | Holds | Suggested blocks |', '|---|---|---|---|');
    for (const s of plan.sections) {
      const blocks = s.blocks.map(b => `\`${b.block}\`${b.kind === 'composition' ? ' (composition)' : ''}: ${b.why}`).join('; ');
      lines.push(`| ${s.index} | ${cell(s.what)} | ${cell(s.holds)} | ${cell(blocks) || 'none found: draw it by eye'} |`);
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}
