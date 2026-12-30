/** What Chromium counts for a page (`Performance.getMetrics`), read so that a count it did not give is never taken for 0. */
export function metric(metrics: readonly { readonly name: string; readonly value: number }[], name: string): number {
  const found = metrics.find(one => one.name === name);
  if (found === undefined) throw new Error(`Chromium did not say ${name}.`);
  return found.value;
}
