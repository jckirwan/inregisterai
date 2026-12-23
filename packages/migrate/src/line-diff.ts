/** A unified diff of two texts, by lines, so the whole change can be read in one file before it is made. */
export function unifiedDiff(file: string, before: string, after: string): string {
  const a = before.split('\n');
  const b = after.split('\n');
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const x = a.slice(head, a.length - tail);
  const y = b.slice(head, b.length - tail);
  // The longest run of lines both keep, between the first and last change.
  const same = Array.from({ length: x.length + 1 }, () => new Int32Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) same[i]![j] = x[i] === y[j] ? same[i + 1]![j + 1]! + 1 : Math.max(same[i + 1]![j]!, same[i]![j + 1]!);
  const ops: { sign: ' ' | '-' | '+'; text: string }[] = a.slice(0, head).map(text => ({ sign: ' ' as const, text }));
  for (let i = 0, j = 0; i < x.length || j < y.length; ) {
    if (i < x.length && j < y.length && x[i] === y[j]) ops.push({ sign: ' ', text: x[i++]! }), j++;
    else if (i < x.length && (j === y.length || same[i + 1]![j]! >= same[i]![j + 1]!)) ops.push({ sign: '-', text: x[i++]! });
    else ops.push({ sign: '+', text: y[j++]! });
  }
  ops.push(...a.slice(a.length - tail).map(text => ({ sign: ' ' as const, text })));
  const near = ops.map((_, at) => ops.slice(Math.max(0, at - 3), at + 4).some(op => op.sign !== ' '));
  const out = [`--- a/${file}`, `+++ b/${file}`];
  let oldLine = 1;
  let newLine = 1;
  for (let at = 0; at < ops.length; ) {
    if (!near[at]) {
      at++, oldLine++, newLine++;
      continue;
    }
    let end = at;
    while (end < ops.length && near[end]) end++;
    const hunk = ops.slice(at, end);
    const olds = hunk.filter(op => op.sign !== '+').length;
    const news = hunk.filter(op => op.sign !== '-').length;
    out.push(`@@ -${oldLine},${olds} +${newLine},${news} @@`, ...hunk.map(op => `${op.sign}${op.text}`));
    oldLine += olds;
    newLine += news;
    at = end;
  }
  return `${out.join('\n')}\n`;
}
