/**
 * Times a scan of 1,500 made-up component files. Run with `bun run scan:bench`.
 * Not part of `bun test`: timing depends on the machine.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMPTY_CONFIG } from '../src/config.ts';
import { scanInDetail } from '../src/scan.ts';

const FILES = 1500;
const words = ['plan', 'team', 'invoice', 'member', 'report', 'billing', 'profile', 'project', 'task', 'note'];

function component(n: number): string {
  const noun = words[n % words.length] ?? 'thing';
  const Name = `${noun.charAt(0).toUpperCase()}${noun.slice(1)}Panel${n}`;
  const rows = 4 + (n % 20);
  const body = Array.from({ length: rows }, (_, i) => `      <li key={${noun}${i}.id} className="${noun}-row">{${noun}${i}.label} {format${i % 7}(${noun}${i}.value)}</li>`).join('\n');
  return `import { useEffect, useState } from 'react';
import { use${noun}Query } from '../api/${noun}';

export function ${Name}({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const { data } = use${noun}Query(id);
  useEffect(() => { track('${noun}', ${n}); }, [id]);
  if (!data) return null;
  return (
    <section className="${noun}-panel">
      <h2>{data.title}</h2>
      <button onClick={() => setOpen(!open)}>{open ? labels.close : labels.open}</button>
      <ul>
${body}
      </ul>
    </section>
  );
}
`;
}

const folder = mkdtempSync(join(tmpdir(), 'inregister-bench-'));
try {
  for (let n = 0; n < FILES; n++) {
    const dir = join(folder, `plugin-${n % 19}`, 'src');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `Panel${n}.tsx`), component(n));
  }
  const started = performance.now();
  const detail = scanInDetail(folder, [], { config: EMPTY_CONFIG });
  const seconds = (performance.now() - started) / 1000;
  console.log(`Scanned ${detail.filesRead} files in ${seconds.toFixed(2)} s. Findings: ${detail.findings.length}. Likely copies: ${detail.counts['likely-copy']}.`);
  if (seconds > 2) {
    console.error('Slower than the 2 second target.');
    process.exitCode = 1;
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}
