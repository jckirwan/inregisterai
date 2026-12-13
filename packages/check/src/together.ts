import { isBind } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, quoteList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';
import type { Card, Visit } from './walk.ts';

/**
 * Settings that only work together, and settings that fight (0040).
 *
 * IR136 one use gives a setting without the one it needs, or two settings that fight. A card says which in `needs` and
 *       `fights`. A node says it too: `otherwise` needs `when`, `enterOn` needs `enter`, and `stagger` needs `each` and
 *       `enter`. A card whose `needs` or `fights` names a setting or word it does not have is refused with the same code.
 *
 * A setting bound to data is only known when the page is drawn, so a rule that asks for a value is not held against it.
 */

/** A rule's other side: a setting, or a setting with the values it must have, written `kind=inline` or `grow=first|last`. */
interface Side {
  readonly name: string;
  readonly values: readonly string[] | undefined;
}

function readSide(text: string): Side {
  const [name = '', values] = text.split('=');
  return { name: name.trim(), values: values === undefined ? undefined : values.split('|').map(value => value.trim()) };
}

function describeSide(side: Side): string {
  return side.values === undefined ? `"${side.name}"` : `"${side.name}" as ${side.values.map(value => `"${value}"`).join(' or ')}`;
}

/** What a node gives for a setting or a word, or `undefined` when it gives nothing. */
function given(visit: Visit, name: string): unknown {
  return visit.node.props?.[name] ?? visit.node.text?.[name];
}

/** Whether a node meets a side for sure: `true`, `false`, or `undefined` when a bound value makes it unknown. */
function meets(visit: Visit, side: Side): boolean | undefined {
  const value = given(visit, side.name);
  if (value === undefined) return false;
  if (side.values === undefined) return true;
  if (isBind(value) || (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')) return undefined;
  return side.values.includes(String(value));
}

export function checkTogether(definition: Definition): Problem[] {
  const out: Problem[] = [];
  for (const card of allCards(definition)) {
    checkCardRules(card, out);
    walkCard(definition, card, visit => {
      checkNodeRules(visit, out);
      const used = visit.node.use === undefined ? undefined : definition.entries[visit.node.use];
      if (used !== undefined) checkUse(visit, used, out);
    });
  }
  return out;
}

/** The names a card's rules may use: its settings and its words. */
function namesOf(card: Card): string[] {
  return [...Object.keys(card.props?.properties ?? {}), ...Object.keys(card.text ?? {})];
}

function checkCardRules(card: Card, out: Problem[]): void {
  // The file is plain JSON, so the values can be anything, whatever the type says.
  const needs: unknown = card.needs;
  const fights: unknown = card.fights;
  const known = namesOf(card);
  const bad = (field: string, text: string): void => {
    out.push(error('IR136', `"${card.name}" has a rule in "${field}" that names ${text}, which it does not have.`, `${card.file}: ${field}`, `Name only the card's own settings and words: ${quoteList(known)}.`));
  };
  const shape = (field: string): void => {
    out.push(
      error(
        'IR136',
        `"${card.name}" writes "${field}" in a shape the check cannot read.`,
        `${card.file}: ${field}`,
        field === 'needs' ? 'Write "needs" as { "setting": "other" } or { "setting": "other=value|value" }.' : 'Write "fights" as { "setting": ["other", "other=value|value"] }.',
      ),
    );
  };
  if (needs !== undefined) {
    if (typeof needs !== 'object' || needs === null || Array.isArray(needs) || Object.values(needs).some(value => typeof value !== 'string')) shape('needs');
    else {
      for (const [name, target] of Object.entries(needs as Record<string, string>)) {
        if (!known.includes(name)) bad('needs', `"${name}"`);
        if (!known.includes(readSide(target).name)) bad('needs', `"${readSide(target).name}"`);
      }
    }
  }
  if (fights !== undefined) {
    if (typeof fights !== 'object' || fights === null || Array.isArray(fights) || Object.values(fights).some(value => !Array.isArray(value) || value.some(one => typeof one !== 'string'))) shape('fights');
    else {
      for (const [name, targets] of Object.entries(fights as Record<string, string[]>)) {
        if (!known.includes(name)) bad('fights', `"${name}"`);
        for (const target of targets) if (!known.includes(readSide(target).name)) bad('fights', `"${readSide(target).name}"`);
      }
    }
  }
}

/** What a page gives one block, held to the block's `needs` and `fights`. */
function checkUse(visit: Visit, used: Card, out: Problem[]): void {
  const needs = used.needs;
  const fights = used.fights;
  if (typeof needs === 'object' && needs !== null) {
    for (const [name, target] of Object.entries(needs)) {
      if (typeof target !== 'string' || given(visit, name) === undefined) continue;
      const side = readSide(target);
      if (meets(visit, side) !== false) continue;
      out.push(
        error(
          'IR136',
          `"${visit.card.name}" gives "${used.name}" "${name}" without ${describeSide(side)}. "${name}" does nothing without it.`,
          `${visit.where}.${used.text?.[name] === undefined ? 'props' : 'text'}.${name}`,
          `Give "${used.name}" ${describeSide(side)} too, or leave "${name}" out.`,
        ),
      );
    }
  }
  if (typeof fights === 'object' && fights !== null) {
    for (const [name, targets] of Object.entries(fights)) {
      if (!Array.isArray(targets) || given(visit, name) === undefined) continue;
      for (const target of targets) {
        const side = readSide(target);
        if (meets(visit, side) !== true) continue;
        out.push(
          error(
            'IR136',
            `"${visit.card.name}" gives "${used.name}" both "${name}" and "${side.name}"${side.values === undefined ? '' : ` as ${JSON.stringify(given(visit, side.name))}`}. They fight: only one of them can say how it looks.`,
            `${visit.where}.props.${name}`,
            `Keep one of them. Leave "${name}" out, or leave "${side.name}" out.`,
          ),
        );
      }
    }
  }
}

/** A node's own settings that only work with another. */
function checkNodeRules(visit: Visit, out: Problem[]): void {
  const { card, node, where, definition } = visit;
  const without = (name: string, needed: string, fix: string): void => {
    out.push(error('IR136', `A node in "${card.name}" has "${name}" but no ${needed}, so "${name}" does nothing.`, `${where}.${name}`, fix));
  };
  if (node.otherwise !== undefined && node.when === undefined) without('otherwise', '"when"', 'Add "when" with the value that chooses between the node and what is drawn otherwise, or put the blocks of "otherwise" in its place.');
  const moving = node.enter !== undefined && node.enter !== 'none';
  if (node.enterOn !== undefined && !moving) without('enterOn', '"enter" step', 'Add "enter" with fade, rise or slide, or leave "enterOn" out.');
  if (node.stagger !== undefined) {
    if (node.each === undefined) without('stagger', '"each"', 'Put "stagger" on a node that repeats with "each", or leave it out.');
    else if (!moving) without('stagger', '"enter" step', 'Add "enter" with fade, rise or slide, or leave "stagger" out.');
    const steps = (definition.scales['stagger']?.steps ?? []).map(String);
    if (!steps.includes(String(node.stagger))) {
      out.push(error('IR105', `A node in "${card.name}" has the stagger "${String(node.stagger)}", which is not a step of the scale "stagger".`, `${where}.stagger`, steps.length > 0 ? `Use one of ${quoteList(steps)}.` : 'Add the scale "stagger" to brands/scales.json first.'));
    }
  }
}
