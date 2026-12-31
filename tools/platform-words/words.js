/**
 * The words one `Intl` writes beside numbers and dates, for one language and its regions. It is plain JavaScript with
 * nothing around it, so the same function runs in Node and in Chromium.
 */
export function wordsOf(tags) {
  const runs = texts => [...new Set(texts.flatMap(text => text.match(/[\p{L}\p{M}]+/gu) ?? []))];
  const units = Intl.supportedValuesOf('unit');
  const beside = ['second', 'minute', 'hour', 'day', 'week', 'month', 'year', 'liter', 'kilometer'];
  const days = [...Array.from({ length: 12 }, (_, month) => Date.UTC(2024, month, 1, 9)), ...Array.from({ length: 7 }, (_, day) => Date.UTC(2024, 0, day + 1, 9))];
  const base = [];
  const alone = Object.fromEntries(units.map(unit => [unit, []]));
  const per = [];
  for (const language of tags) {
    for (const style of ['long', 'short']) {
      for (const time of days) {
        base.push(new Intl.DateTimeFormat(language, { day: 'numeric', month: style, weekday: style, year: 'numeric', hour: 'numeric', timeZone: 'UTC', calendar: 'gregory' }).format(time));
        base.push(new Intl.DateTimeFormat(language, { month: style, year: 'numeric', timeZone: 'UTC', calendar: 'gregory' }).format(time));
      }
      for (const size of [1e3, 2e3, 1e6, 2e6, 1e9, 2e9, 1e12, 2e12]) base.push(new Intl.NumberFormat(language, { notation: 'compact', compactDisplay: style }).format(size));
      for (const unit of ['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year']) for (const count of [-2, -1, 0, 1, 2]) base.push(new Intl.RelativeTimeFormat(language, { numeric: 'auto', style }).format(count, unit));
      for (const type of ['conjunction', 'disjunction']) base.push(new Intl.ListFormat(language, { type, style }).format(['1', '2', '3']));
      for (const unit of units) for (const count of [1, 2, 5]) alone[unit].push(new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: style }).format(count));
      for (const unit of units) for (const under of beside) for (const count of [1, 2]) per.push({ unit, under, text: new Intl.NumberFormat(language, { style: 'unit', unit: `${unit}-per-${under}`, unitDisplay: style }).format(count) });
    }
  }
  const byUnit = Object.fromEntries(units.map(unit => [unit, runs(alone[unit])]));
  // What two units joined write that neither writes alone, such as "per" or "pro".
  const joined = per.flatMap(({ unit, under, text }) => runs([text]).filter(run => !byUnit[unit].includes(run) && !byUnit[under].includes(run)));
  return { base: runs(base), per: [...new Set(joined)], units: byUnit };
}
