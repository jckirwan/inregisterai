/**
 * The colouring of code (`code-colour.ts`) loads when code with a language is first drawn, so a page without any never takes
 * it. A server imports `code-colour-load-now.ts`, since it draws at once.
 */
type Colouring = typeof import('./code-colour.ts');

export const CODE_LANGUAGES = ['javascript', 'typescript', 'json', 'css', 'html', 'shell', 'python', 'sql'] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

/** What a part is: each takes its own brand setting, such as `--code-keyword`. Plain words have none. */
export type CodeKind = 'keyword' | 'string' | 'number' | 'comment' | 'name';

export interface CodePart {
  readonly text: string;
  readonly kind?: CodeKind;
}

export const isCodeLanguage = (value: unknown): value is CodeLanguage => (CODE_LANGUAGES as readonly unknown[]).includes(value);

/** The class that gives each kind its brand colour. Written out whole, so the stylesheet's scan finds each one. */
export const CODE_CLASSES: Readonly<Record<CodeKind, string>> = { keyword: 'ir-code-keyword', string: 'ir-code-string', number: 'ir-code-number', comment: 'ir-code-comment', name: 'ir-code-name' };

export const held: { colour?: Colouring; loading?: Promise<void> } = {};

/** Calls `ready` once the code is here. A failed load is asked again by the next code that is drawn. */
export function loadColour(ready: () => void): void {
  held.loading ??= import('./code-colour.ts').then(
    colour => {
      held.colour = colour;
    },
    () => {
      delete held.loading;
    },
  );
  void held.loading.then(() => {
    if (held.colour !== undefined) ready();
  });
}
