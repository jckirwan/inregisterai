/**
 * Splits code into coloured parts, by language. It reads, and draws nothing: every part is set as plain words by whoever
 * draws it, so nothing in the code can become markup. It is a small reader, not a parser: a part it does not know stays plain.
 */
export const CODE_LANGUAGES = ['javascript', 'typescript', 'json', 'css', 'html', 'shell', 'python', 'sql'] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

/** What a part is: each takes its own brand setting, such as `--code-keyword`. Plain words have none. */
export type CodeKind = 'keyword' | 'string' | 'number' | 'comment' | 'name';

export interface CodePart {
  readonly text: string;
  readonly kind?: CodeKind;
}

const JS = 'as async await break case catch class const continue debugger default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while with yield';
const KEYWORDS: Readonly<Record<CodeLanguage, string>> = {
  javascript: JS,
  typescript: `${JS} abstract any boolean declare enum implements interface is keyof namespace never number private protected public readonly satisfies string symbol type unknown`,
  json: 'true false null',
  css: 'important',
  html: '',
  shell: 'case do done elif else esac export fi for function if in local return then until while',
  python: 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield',
  sql: 'add all alter and as asc between by case create delete desc distinct drop else end exists from group having in index inner insert into is join left like limit not null offset on or order outer primary key references right select set table then union update values view when where',
};

const DOUBLE = String.raw`"(?:[^"\\\n]|\\.)*"?`;
const SINGLE = String.raw`'(?:[^'\\\n]|\\.)*'?`;
const BACKTICK = String.raw`\x60(?:[^\x60\\]|\\[\s\S])*\x60?`;
const NUMBER = String.raw`\b\d[\w.]*`;
const SLASHES = String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`;

/** The patterns of each language: comment, string, number, then word. Each runs in step with the length of the code. */
const PATTERNS: Readonly<Record<CodeLanguage, readonly [string, string, string, string]>> = {
  javascript: [SLASHES, `${DOUBLE}|${SINGLE}|${BACKTICK}`, NUMBER, String.raw`[A-Za-z_$][\w$]*`],
  typescript: [SLASHES, `${DOUBLE}|${SINGLE}|${BACKTICK}`, NUMBER, String.raw`[A-Za-z_$][\w$]*`],
  json: [String.raw`(?!)`, DOUBLE, String.raw`-?\b\d[\w.+-]*`, String.raw`[A-Za-z]+`],
  css: [String.raw`\/\*[\s\S]*?(?:\*\/|$)`, `${DOUBLE}|${SINGLE}`, String.raw`#[0-9a-fA-F]{3,8}\b|\b\d[\w.%]*`, String.raw`[A-Za-z_-][\w-]*`],
  html: [String.raw`<!--[\s\S]*?(?:-->|$)`, `${DOUBLE}|${SINGLE}`, String.raw`(?!)`, String.raw`<\/?[A-Za-z][\w-]*|\/?>|(?<![\w:.-])[A-Za-z_:][\w:.-]*(?==)`],
  shell: [String.raw`(?<![^\s;])#[^\n]*`, `${DOUBLE}|${SINGLE}`, NUMBER, String.raw`\$\{?\w+\}?|--?[A-Za-z][\w-]*|[A-Za-z_][\w-]*`],
  python: [String.raw`#[^\n]*`, `${DOUBLE}|${SINGLE}`, NUMBER, String.raw`[A-Za-z_]\w*`],
  sql: [String.raw`--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`, `${DOUBLE}|${SINGLE}`, NUMBER, String.raw`[A-Za-z_]\w*`],
};

export const isCodeLanguage = (value: unknown): value is CodeLanguage => (CODE_LANGUAGES as readonly unknown[]).includes(value);

/** The code as parts, in order. Put together, their words are the code. */
export function colourCode(code: string, language: CodeLanguage): CodePart[] {
  const [comment, string, number, word] = PATTERNS[language];
  const pattern = new RegExp(`(${comment})|(${string})|(${number})|(${word})`, 'g');
  const keywords = new Set(KEYWORDS[language].split(' '));
  const parts: CodePart[] = [];
  let at = 0;
  for (const match of code.matchAll(pattern)) {
    const [text, isComment, isString, isNumber] = match;
    if (text === '') continue;
    const after = code.slice(match.index + text.length, match.index + text.length + 2).trimStart();
    let kind: CodeKind | undefined;
    if (isComment !== undefined) kind = 'comment';
    else if (isString !== undefined) kind = language === 'json' && after.startsWith(':') ? 'name' : 'string';
    else if (isNumber !== undefined) kind = 'number';
    else if (language === 'html') kind = text.startsWith('<') || text.endsWith('>') ? 'keyword' : 'name';
    else if (keywords.has(language === 'sql' ? text.toLowerCase() : text)) kind = 'keyword';
    else if (language === 'shell' && text.startsWith('$')) kind = 'number';
    else if (language === 'css' ? after.startsWith(':') : after.startsWith('(')) kind = 'name';
    if (kind === undefined) continue;
    if (match.index > at) parts.push({ text: code.slice(at, match.index) });
    parts.push({ text, kind });
    at = match.index + text.length;
  }
  if (at < code.length) parts.push({ text: code.slice(at) });
  return parts;
}

/** The class that gives each kind its brand colour. Written out whole, so the stylesheet's scan finds each one. */
export const CODE_CLASSES: Readonly<Record<CodeKind, string>> = { keyword: 'ir-code-keyword', string: 'ir-code-string', number: 'ir-code-number', comment: 'ir-code-comment', name: 'ir-code-name' };
