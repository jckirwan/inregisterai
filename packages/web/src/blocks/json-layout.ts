/**
 * JSON set out on lines, two spaces a level. The words are read to see they are JSON, and then only the space between their
 * parts is changed: no number, name or order is rewritten. Nothing when they are not JSON.
 */
export function layJson(words: string): string | undefined {
  try {
    JSON.parse(words);
  } catch {
    return undefined;
  }
  // A string is one part, so nothing inside it is touched.
  const parts = words.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) ?? [];
  let depth = 0;
  let out = '';
  const line = (): string => `\n${'  '.repeat(depth)}`;
  parts.forEach((part, index) => {
    if (part === '{' || part === '[') {
      depth += 1;
      const empty = parts[index + 1] === (part === '{' ? '}' : ']');
      out += empty ? part : part + line();
    } else if (part === '}' || part === ']') {
      depth -= 1;
      const empty = parts[index - 1] === (part === '}' ? '{' : '[');
      out += empty ? part : line() + part;
    } else if (part === ',') out += part + line();
    else out += part === ':' ? ': ' : part;
  });
  return out;
}
