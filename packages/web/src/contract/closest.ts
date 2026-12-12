/** The few names nearest to one that was asked for, so an answer of "absent" can say what was probably meant. */
export function closestOf(wanted: string, known: readonly string[], limit = 3): string[] {
  const distance = (a: string, b: string): number => {
    let previous = Array.from({ length: b.length + 1 }, (_unused, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      const current = [i];
      for (let j = 1; j <= b.length; j += 1) {
        const swap = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
        current.push(Math.min(swap, (previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1));
      }
      previous = current;
    }
    return previous[b.length] ?? 0;
  };
  return known
    .map(name => ({ name, score: name.startsWith(wanted) || wanted.startsWith(name) ? 0 : distance(wanted, name) }))
    .filter(item => item.score <= Math.max(2, Math.floor(wanted.length / 3)))
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(item => item.name);
}
