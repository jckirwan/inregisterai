/** The helpers that group, add up and number the items of a list (0284). */
import { spend } from '../work.ts';
import { momentOf } from './moment.ts';
import { MOST_MADE, asNumber, fieldOf, fieldsOf, groupOf, keyOf, listOf, missing, nameOf, namesOf, numberOf, sumOf, words, type HelperCode } from './parts.ts';

/** The longest name `computed` gives a new field. */
const MOST_NAME = 64;

/** Cells shared out among the items of a list by their amounts, the largest remainders getting the cells left over. */
function shareCells(value: unknown, args: Readonly<Record<string, unknown>>): readonly { key: string; item: string; place: number }[] {
  const of = nameOf(args['of'] ?? '');
  const count = args['count'] === undefined ? 100 : Math.min(MOST_MADE, Math.max(0, Math.trunc(asNumber(args['count'])) || 0));
  const items = listOf(value);
  const amounts = items.map(item => Math.max(0, numberOf(of === '' ? item : fieldOf(item, of)) ?? 0));
  const total = amounts.reduce((sum, one) => sum + one, 0);
  if (total <= 0 || !Number.isFinite(total)) return [];
  const shares = amounts.map(amount => (amount / total) * count);
  const cells = shares.map(Math.floor);
  const left = count - cells.reduce((sum, one) => sum + one, 0);
  const order = shares.map((share, index) => ({ index, over: share - Math.floor(share) })).sort((one, other) => other.over - one.over || one.index - other.index);
  for (const { index } of order.slice(0, Math.max(0, left))) cells[index] = (cells[index] ?? 0) + 1;
  spend(4 * count);
  const out: { key: string; item: string; place: number }[] = [];
  cells.forEach((many, index) => {
    for (let at = 0; at < many; at += 1) out.push({ key: String(out.length + 1), item: keyOf(items[index]) ?? String(index + 1), place: index + 1 });
  });
  return out;
}

/**
 * The web's code for every helper the product ships. A site's own helper has none: it is steps, each one of these (0084).
 *
 * The definition holds each helper's name, shapes and worked cases (`helpers.json`).
 * `satisfies` makes a helper with no code here a type error, and the test runs every worked case against this code.
 */
/** The most fields `grouped-levels` and `column-groups` group by, and the most it adds up, so their work stays bounded. */
const MOST_LEVELS = 4;

const MOST_TOTALS = 12;

/** A group's name in a key is this long at most, so a key does not grow with what the items say. */
const MOST_IN_KEY = 64;

/** The names a row of `grouped-levels` says of itself, which no total may take. */
const ROW_NAMES: ReadonlySet<string> = new Set(['key', 'level', 'label', 'count', 'open']);

/** A field name, or a list of them, as names: at most so many. */
const fieldNames = (value: unknown, most: number): readonly string[] => namesOf(value).slice(0, most).map(nameOf).filter(name => name !== '');

/** A field of an item as a group's name. What has none is named by empty words. */
function groupName(item: unknown, field: string): string {
  const held = fieldOf(item, field);
  const name = missing(held) ? '' : nameOf(held);
  spend(1 + (name.length >> 6));
  return name;
}

/**
 * Items grouped by several fields, as one flat list in the order a tree is drawn (0218): a row for each group, one level for
 * each field, and under the last its items, a level deeper. Every row says its `level`, so the list is also a table's `levels`.
 */
function groupedLevels(value: unknown, args: Readonly<Record<string, unknown>>): readonly object[] {
  const list = listOf(value);
  const by = fieldNames(args['by'], MOST_LEVELS);
  // Each group row says each total's name again, so a long one is left out, as a long name is for a new field.
  const totals = fieldNames(args['total'], MOST_TOTALS).filter(name => name.length <= MOST_IN_KEY && !ROW_NAMES.has(name));
  const leaf = nameOf(args['leaf'] ?? '');
  const leaves = args['leaves'] !== false;
  const open = args['open'] === undefined ? by.length : Math.max(0, Math.trunc(asNumber(args['open'])) || 0);
  interface Group {
    readonly items: unknown[];
    readonly under: Map<string, Group>;
  }
  const root: Group = { items: [], under: new Map() };
  for (const item of list) {
    let group = root;
    for (const field of by) {
      const name = groupName(item, field);
      let next = group.under.get(name);
      if (next === undefined) group.under.set(name, (next = { items: [], under: new Map() }));
      group = next;
      group.items.push(item);
    }
    if (by.length === 0) group.items.push(item);
  }
  spend(list.length * totals.length);
  const rows: object[] = [];
  const taken = new Set<string>();
  /** A key not used before: two long names may be cut to the same one. */
  // Each name remembers where its numbers got to, so the same name many times does not try them all again.
  const reached = new Map<string, number>();
  const fresh = (wanted: string): string => {
    let key = wanted;
    let next = reached.get(wanted) ?? 2;
    for (; taken.has(key); next += 1) {
      spend(1);
      key = `${wanted} ${next}`;
    }
    reached.set(wanted, next);
    taken.add(key);
    return key;
  };
  const places = new Map<unknown, number>();
  if (leaves) list.forEach((item, index) => places.set(item, index + 1));
  const leafRow = (item: unknown, level: number): void => {
    const fields = typeof item === 'object' && item !== null && !Array.isArray(item) ? (item as Record<string, unknown>) : {};
    spend(4);
    const key = keyOf(item) ?? `row-${places.get(item)}`;
    rows.push({ ...fields, key, level, ...(leaf === '' ? {} : { label: words(fieldOf(item, leaf)) }) });
  };
  const walk = (group: Group, level: number, path: string): void => {
    if (level > by.length) {
      if (leaves) for (const item of group.items) leafRow(item, level);
      return;
    }
    // What has no name comes last, as `grouped` puts it.
    const unnamed = group.under.get('');
    const named = [...group.under].filter(([name]) => name !== '');
    for (const [name, under] of unnamed === undefined ? named : [...named, ['', unnamed] as const]) {
      const key = fresh(`${path}/${name.slice(0, MOST_IN_KEY)}`);
      // Each total walks the group once, so the work is the items times the levels times the totals.
      spend(under.items.length * totals.length);
      const row: Record<string, unknown> = { key, level, label: name, count: under.items.length };
      for (const total of totals) Object.defineProperty(row, total, { value: sumOf(under.items, total), enumerable: true, writable: true, configurable: true });
      // Closed below the levels that start open, where there is something under it.
      if (level > open && (level < by.length || leaves)) row['open'] = false;
      rows.push(row);
      walk(under, level + 1, key);
    }
  };
  if (by.length === 0) {
    if (leaves) for (const item of list) leafRow(item, 1);
    return rows;
  }
  walk(root, 1, '');
  return rows;
}

/**
 * The groups over a table's columns, from two or more fields of each column (0218): a run is columns side by side that share
 * that field and every field before it. `part: keys` gives each column's names, for the table's `groupkeys`.
 */
function columnGroups(value: unknown, args: Readonly<Record<string, unknown>>): readonly unknown[] {
  const columns = listOf(value);
  const by = fieldNames(args['by'], MOST_LEVELS);
  spend(columns.length * by.length);
  const names = columns.map(column => by.map(field => groupName(column, field)));
  if (args['part'] === 'keys') return names;
  const runs: { key: string; level: number; label: string; span: number }[] = [];
  by.forEach((_, depth) => {
    let run: (typeof runs)[number] | undefined;
    let before: readonly string[] = [];
    names.forEach((column, at) => {
      spend(depth + 1);
      const name = column[depth] as string;
      if (name === '') run = undefined;
      else if (run !== undefined && column.slice(0, depth + 1).every((one, index) => one === before[index])) run.span += 1;
      else runs.push((run = { key: `${depth + 1}-${at + 1}`, level: depth + 1, label: name, span: 1 }));
      before = column;
    });
  });
  return runs;
}

/** The most row fields, column fields and value fields `pivot` takes, and the most columns it makes (0252). */
const MOST_PIVOT_ROWS = 6;

const MOST_PIVOT_ACROSS = 2;

const MOST_PIVOT_VALUES = 4;

const MOST_PIVOT_COLUMNS = 200;

/** How `pivot` may put the numbers of a group together, by name. */
const SUMS: ReadonlySet<string> = new Set(['sum', 'count', 'average', 'least', 'most']);

interface Measure {
  readonly field: string;
  readonly is: string;
  readonly label: string;
}

/** The value fields of a pivot: each a field's name, or `{ field, is, label }`. What names no field is left out. */
function measuresOf(value: unknown, is: unknown): readonly Measure[] {
  return namesOf(value)
    .slice(0, MOST_PIVOT_VALUES)
    .flatMap(one => {
      const group = groupOf(one);
      const field = nameOf(group === undefined ? one : (fieldOf(group, 'field') ?? ''));
      const asked = nameOf(fieldOf(group, 'is') ?? is ?? '');
      return field === '' ? [] : [{ field, is: SUMS.has(asked) ? asked : 'sum', label: nameOf(fieldOf(group, 'label') ?? field) }];
    });
}

/** The records of a group put together, or nothing when there is none to say. */
function measured(items: readonly unknown[], { field, is }: Measure): number | null {
  if (items.length === 0) return null;
  spend(items.length);
  let count = 0;
  let sum = 0;
  let least = Number.POSITIVE_INFINITY;
  let most = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    const held = fieldOf(item, field);
    if (is === 'count') {
      if (!missing(held)) count += 1;
      continue;
    }
    const number = numberOf(held);
    if (number === undefined) continue;
    count += 1;
    sum += number;
    least = Math.min(least, number);
    most = Math.max(most, number);
  }
  if (is === 'count') return count;
  if (count === 0) return null;
  return is === 'sum' ? sum : is === 'average' ? sum / count : is === 'least' ? least : most;
}

/** A group of records by the values of some fields, with the groups under it in the order they are first met. */
interface Split {
  readonly items: unknown[];
  readonly under: Map<string, Split>;
}

/** Records split by one field after another. */
function splitBy(list: readonly unknown[], by: readonly string[]): Split {
  const root: Split = { items: [...list], under: new Map() };
  for (const item of list) {
    let group = root;
    for (const field of by) {
      const name = groupName(item, field);
      let next = group.under.get(name);
      if (next === undefined) group.under.set(name, (next = { items: [], under: new Map() }));
      group = next;
      group.items.push(item);
    }
  }
  return root;
}

/** The groups under one, those with no name last, as `grouped` puts them. */
function inside(group: Split): readonly (readonly [string, Split])[] {
  const unnamed = group.under.get('');
  const named = [...group.under].filter(([name]) => name !== '');
  return unnamed === undefined ? named : [...named, ['', unnamed]];
}

/**
 * Records made into a pivot table (0252): a row for each group of the `by` fields, as a tree, and a column for each group of
 * the `across` fields and each value. `part` says which list: `rows`, each with its cells; `columns`; `keys`, the names over
 * each column for a table's `groupkeys`, the first for the rows' own column; `groups`, the runs of those names for its
 * `groups` slot; and `totals`, one cell for each column over every record.
 */
function pivot(value: unknown, args: Readonly<Record<string, unknown>>): readonly unknown[] {
  const list = listOf(value);
  const by = fieldNames(args['by'], MOST_PIVOT_ROWS);
  const across = fieldNames(args['across'], MOST_PIVOT_ACROSS);
  const measures = measuresOf(args['values'], args['is']);
  const part = nameOf(args['part'] ?? 'rows');
  if (measures.length === 0) return [];
  spend(list.length * (by.length + across.length + 1));

  /** Which column group each record is in, by the values of the `across` fields. */
  const tupleOf = (item: unknown): string => JSON.stringify(across.map(field => groupName(item, field)));
  const tuples: (readonly string[])[] = [];
  const walk = (group: Split, names: readonly string[]): void => {
    if (names.length === across.length) {
      if (tuples.length * measures.length < MOST_PIVOT_COLUMNS) tuples.push(names);
      return;
    }
    for (const [name, under] of inside(group)) walk(under, [...names, name]);
  };
  if (across.length > 0) walk(splitBy(list, across), []);
  else tuples.push([]);
  const columns = tuples.flatMap(names => measures.map(measure => ({ tuple: JSON.stringify(names), group: names, measure, total: false })));
  if (args['total'] === true && across.length > 0) for (const measure of measures) columns.push({ tuple: '', group: [], measure, total: true });
  const keyFor = (at: number): string => `c${at + 1}`;

  if (part === 'columns') return columns.map(({ group, measure, total }, at) => ({ key: keyFor(at), group, label: measure.label, field: measure.field, is: measure.is, total }));
  if (part === 'keys') return [[], ...columns.map(column => column.group)];
  if (part === 'groups') {
    const fields = across.map((_, at) => `g${at}`);
    const named = [[], ...columns.map(column => column.group)].map(group => Object.fromEntries(fields.map((field, at) => [field, group[at] ?? ''])));
    return columnGroups(named, { by: fields });
  }

  /** The cells of some records, one for each column. */
  const cells = (items: readonly unknown[]): readonly { key: string; value: number | null }[] => {
    const bucket = new Map<string, unknown[]>();
    spend(items.length + columns.length);
    for (const item of items) {
      const tuple = tupleOf(item);
      const held = bucket.get(tuple);
      if (held === undefined) bucket.set(tuple, [item]);
      else held.push(item);
    }
    return columns.map((column, at) => ({ key: keyFor(at), value: measured(column.total ? items : (bucket.get(column.tuple) ?? []), column.measure) }));
  };
  if (part === 'totals') return cells(list);

  const open = args['open'] === undefined ? by.length : Math.max(0, Math.trunc(asNumber(args['open'])) || 0);
  const rows: object[] = [];
  const taken = new Set<string>();
  const tree = (group: Split, level: number, path: string): void => {
    for (const [name, under] of inside(group)) {
      // Two long names may be cut to the same key, so a number tells them apart.
      let key = `${path}/${name.slice(0, MOST_IN_KEY)}`;
      for (let next = 2; taken.has(key); next += 1) {
        spend(1);
        key = `${path}/${name.slice(0, MOST_IN_KEY)} ${next}`;
      }
      taken.add(key);
      const branch = level < by.length;
      rows.push({ key, level, label: name, count: under.items.length, branch, ...(branch && level > open ? { open: false } : {}), cells: cells(under.items) });
      if (branch) tree(under, level + 1, key);
    }
  };
  if (by.length > 0) tree(splitBy(list, by), 1, '');
  return rows;
}


/** Each by its name. */
export const HELPERS = {
  pivot,
  'grouped-levels': groupedLevels,
  'column-groups': columnGroups,
  grouped: (value, args) => {
    const by = nameOf(args['by'] ?? '');
    const part = args['part'];
    const groups = new Map<string, unknown[]>();
    for (const item of listOf(value)) {
      const kept = fieldOf(item, by);
      // By the day or the month of a moment, such as the day a message was sent.
      const day = part === 'day' || part === 'month' ? (momentOf(kept)?.day ?? '') : '';
      const held = part === 'day' ? day : part === 'month' ? day.slice(0, 7) : kept;
      // Each item is in one group, so a list or a group of fields is no name to group by.
      const key = missing(held) ? '' : nameOf(held);
      spend(1 + (key.length >> 6));
      const group = groups.get(key);
      if (group === undefined) groups.set(key, [item]);
      else group.push(item);
    }
    const rest = groups.get('');
    groups.delete('');
    if (rest !== undefined) groups.set('', rest);
    const total = nameOf(args['total'] ?? '');
    return [...groups].map(([key, items]) => (total === '' ? { key, items } : { key, items, total: sumOf(items, total) }));
  },
  'number-run': (value, args) => {
    const from = Math.trunc(asNumber(value));
    const to = Math.trunc(asNumber(args['to']));
    const step = Math.abs(Math.trunc(asNumber(args['step']))) || 1;
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) return [];
    const count = Math.min(MOST_MADE, Math.floor(Math.abs(to - from) / step) + 1);
    spend(4 * count);
    const turn = to < from ? -step : step;
    return Array.from({ length: count }, (_, index) => ({ key: String(from + index * turn), number: from + index * turn }));
  },
  computed: (value, args) => {
    const first = nameOf(args['first'] ?? '');
    const second = nameOf(args['second'] ?? '');
    const asked = nameOf(args['as'] ?? '');
    const as = asked !== '' && asked.length <= MOST_NAME ? asked : 'result';
    const is = args['is'];
    const list = listOf(value);
    spend(4 * list.length);
    return list.map(item => {
      const one = numberOf(fieldOf(item, first));
      const other = numberOf(fieldOf(item, second));
      const group = groupOf(item);
      if (group === undefined || one === undefined || other === undefined) return item;
      const made = is === 'plus' ? one + other : is === 'minus' ? one - other : is === 'times' ? one * other : is === 'divided' ? (other === 0 ? 0 : one / other) : undefined;
      if (made === undefined) return item;
      spend(1 + fieldsOf(group).length);
      return { ...group, [as]: made };
    });
  },
  'share-cells': shareCells,
  numbered: (value, args) => {
    const list = listOf(value);
    const next = nameOf(args['next'] ?? '');
    // Turned round first, so the place, the sides and the item after are those of the order that is drawn.
    const drawn = args['reverse'] === true ? [...list].reverse() : list;
    return drawn.map((item, index) => {
      const group = groupOf(item);
      if (group === undefined) return item;
      spend(4 + fieldsOf(group).length);
      const following = next === '' ? undefined : fieldOf(drawn[index + 1], next);
      return { ...group, place: index + 1, odd: index % 2 === 0, last: index === drawn.length - 1, ...(following === undefined ? {} : { next: following }) };
    });
  },
} as const satisfies Readonly<Record<string, HelperCode>>;
