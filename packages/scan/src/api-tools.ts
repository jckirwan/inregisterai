/**
 * Which tools a codebase reaches its backend with, seen from its imports and a few tell-tale uses.
 * It adds no finding and changes no count: it is one line in the report.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { blankComments } from './markup.ts';

interface Sign {
  readonly tool: string;
  /** The module imported, matched whole. */
  readonly module?: RegExp;
  /** A name the import must take, when the module does more than one job. */
  readonly takes?: RegExp;
  /** A use in the code that needs no import. */
  readonly use?: RegExp;
  /** A use that must also be there, for a tool that may not call a backend at all. */
  readonly also?: RegExp;
}

const CALLS = /(?<![\w$])(?:fetch|\$fetch|ofetch|apiFetch)\s*\(|\baxios\b|\b(?:api|http|client)\s*\.\s*(?:get|post|put|patch|delete)\s*[(<]/;

const SIGNS: readonly Sign[] = [
  { tool: 'RTK Query', module: /^@reduxjs\/toolkit\/query(?:\/.*)?$/ },
  { tool: 'Redux thunks', module: /^@reduxjs\/toolkit$/, takes: /\bcreateAsyncThunk\b/ },
  { tool: 'Redux thunks', module: /^redux-thunk$/ },
  { tool: 'Apollo Client', module: /^(?:@apollo\/client(?:\/.*)?|@vue\/apollo-composable)$/ },
  { tool: 'urql', module: /^(?:urql|@urql\/.+)$/ },
  { tool: 'graphql-request', module: /^graphql-request$/ },
  { tool: 'axios', module: /^axios$/ },
  { tool: 'TanStack Query', module: /^(?:@tanstack\/(?:[a-z]+-)?query(?:-core)?|react-query)$/ },
  { tool: 'SWR', module: /^swr(?:\/.*)?$/ },
  { tool: 'ofetch', module: /^ofetch$/, use: /(?<![\w$.])\$fetch\s*(?:<[^<>()]*>)?\(/ },
  { tool: 'Pinia', module: /^pinia$/, also: CALLS },
  { tool: 'Inertia', module: /^@inertiajs\/.+$/ },
  // Laravel is a composer package, so its Vite plugin and its composer.json are what show it.
  { tool: 'Laravel', module: /^laravel-vite-plugin(?:\/.*)?$/ },
  { tool: 'Laravel Sanctum', use: /['"`][^'"`\n]*\/sanctum\/csrf-cookie/ },
  { tool: 'the WordPress REST API', module: /^(?:@wordpress\/api-fetch|wpapi)$/, use: /['"`][^'"`\n]*(?:\/wp-json\/|[?&]rest_route=)/ },
  { tool: 'MSAL', module: /^@azure\/msal-.+$/ },
  { tool: 'next-auth', module: /^(?:next-auth|@auth\/(?:core|sveltekit|express))(?:\/.*)?$/ },
  { tool: 'passport-saml', module: /^(?:passport-saml|@node-saml\/.+)$/ },
  { tool: 'oidc-client-ts', module: /^(?:oidc-client-ts|oidc-client|react-oidc-context)$/ },
  { tool: 'openid-client', module: /^(?:openid-client|passport-openidconnect)$/ },
  { tool: 'Keycloak', module: /^keycloak-js$/ },
  { tool: 'Auth0', module: /^@auth0\/.+$/ },
];

/**
 * An import or export from a module, a bare import, or `require()` and `import()`. The quote must close on the same line.
 * The clause holds no `=` and is bounded, so reading stays in step with the size of the file.
 */
const IMPORT = /^[ \t]*(?:import|export)\b([^'"`;()=]{0,2000}?)\bfrom\s*['"]([^'"\n]+)['"]|^[ \t]*import\s*['"]([^'"\n]+)['"]|(?<![\w$.'"`])(?:require|import)\s*\(\s*['"]([^'"\n]+)['"]/gm;

const WITH_SCRIPT_BLOCKS = /\.(?:vue|svelte|astro|html?|php)$/i;

/** What is inside each `<script>` element, found by walking forward once. */
function scripts(source: string): string[] {
  const open = /<script\b/gi;
  const close = /<\/script>/gi;
  const found: string[] = [];
  while (open.exec(source) !== null) {
    const start = source.indexOf('>', open.lastIndex);
    if (start === -1) break;
    close.lastIndex = start;
    const end = close.exec(source);
    if (end === null) break;
    found.push(source.slice(start + 1, end.index));
    open.lastIndex = close.lastIndex;
  }
  return found;
}

/** The script of a file: all of it, or only what is in `<script>` elements (and Astro's front matter) for a markup file. */
function scriptOf(file: string, source: string): string {
  if (!WITH_SCRIPT_BLOCKS.test(file)) return source;
  const front = /^---\n([\s\S]*?)\n---/.exec(source)?.[1];
  return [...(front === undefined ? [] : [front]), ...scripts(source)].join('\n');
}

/** Cheap words one of which every sign needs, so most files are not looked at twice. */
const WORTH_A_LOOK = /reduxjs|redux-thunk|apollo|urql|graphql-request|axios|[-/]query\b|['"]swr\b|fetch['"]|\$fetch|pinia|inertiajs|laravel-vite|sanctum|wordpress|wpapi|wp-json|rest_route|msal|auth|saml|oidc|openid|keycloak/;

/** The tools one file shows, in the order of the table. */
export function apiToolsIn(file: string, source: string): string[] {
  if (!WORTH_A_LOOK.test(source)) return [];
  const code = blankComments(scriptOf(file, source), 'script');
  const imports: { module: string; clause: string }[] = [];
  IMPORT.lastIndex = 0;
  for (let match = IMPORT.exec(code); match !== null; match = IMPORT.exec(code)) {
    const clause = match[1] ?? '';
    // `import type` brings no code, so it calls nothing.
    if (/^\s*type\s/.test(clause)) continue;
    imports.push({ module: match[2] ?? match[3] ?? match[4] ?? '', clause });
  }
  const found = SIGNS.filter(sign => {
    const imported = sign.module !== undefined && imports.some(one => sign.module!.test(one.module) && (sign.takes === undefined || sign.takes.test(one.clause)));
    return (imported || (sign.use !== undefined && sign.use.test(code))) && (sign.also === undefined || sign.also.test(code));
  });
  return [...new Set(found.map(sign => sign.tool))];
}

/**
 * Whether a `composer.json` in the scanned folder or the one above requires Laravel. Only the names under `require`
 * are read, and nothing from the file is written anywhere.
 */
export function requiresLaravel(folder: string): boolean {
  return ['composer.json', '../composer.json'].some(name => {
    try {
      const data = JSON.parse(readFileSync(join(folder, name), 'utf8')) as { require?: unknown } | null;
      return typeof data?.require === 'object' && data.require !== null && Object.keys(data.require).includes('laravel/framework');
    } catch {
      return false;
    }
  });
}

/** The order tools are listed in, however the files are read. */
export function inOrder(tools: ReadonlySet<string>): string[] {
  return [...new Set(SIGNS.map(sign => sign.tool))].filter(tool => tools.has(tool));
}
