/**
 * The door for AI agents: an MCP server over the registry, with three tools.
 *
 * The list is short on purpose. Every tool's description is read by the agent in every session, used or not.
 */
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { formatFound } from '../../generate/src/find.ts';
import { print, printDefault, ownValue } from '@inregister/definition';
import type { Problem } from '../../check/src/index.ts';
import { MAX_CHANGE_RECIPES, unknownPart } from './registry.ts';
import type { Change, Registry } from './registry.ts';
import { migrationSteps, screenSteps } from './migrate.ts';
import { formatPart } from './parts.ts';
import { formatCodeRecipe, formatCodeRecipes } from './code-recipes.ts';
import { formatRecipe, formatRecipes, matchLine } from './recipes.ts';

const text = (said: string, isError = false): { content: { type: 'text'; text: string }[]; isError?: boolean } => ({ content: [{ type: 'text', text: said }], ...(isError ? { isError: true } : {}) });

function problemLines(problems: readonly Problem[]): string {
  return problems.map(problem => `- ${problem.code} ${problem.where}: ${problem.message}${problem.fix === undefined ? '' : ` Fix: ${problem.fix}`}`).join('\n');
}

/** The most characters a search may be. */
const MAX_QUERY = 500;

const placed = z.unknown().describe('A placed block, such as { "outside-link": { "look": "button", "href": "@content.bio.link", "text": "#bio.link" } }');
const items = z.record(z.string(), z.unknown());

/** An object that takes only the parts it names. Anything else is refused in the door's own words, never dropped on the way to it. */
const closed = <T extends z.ZodRawShape>(shape: T): z.ZodObject<T, z.core.$strict> =>
  z.strictObject(shape, {
    error: issue => {
      if (issue.code !== 'unrecognized_keys') return undefined;
      const said = unknownPart(String(issue.keys[0]), Object.keys(shape));
      return `${said.message} Fix: ${said.fix}`;
    },
  });

const iconNode = z.tuple([z.string(), z.record(z.string(), z.string())]);
const iconSet = closed({
  name: z.string().describe('Lowercase letters, digits and hyphens. It becomes assets/<name>.json'),
  kind: z.literal('icon-set'),
  style: z.enum(['line', 'fill']),
  viewBox: z.string(),
  licence: z.string(),
  icons: z.record(z.string(), z.array(iconNode)).describe('icons[name] = a list of [element, { attribute: value }]. Only plain drawing elements are allowed'),
  aliases: z.record(z.string(), z.string()).optional().describe('aliases[shared name] = this set\'s own name'),
  flip: z.array(z.string()).optional().describe('Icons to mirror in right-to-left languages'),
});

const fontFace = closed({
  file: z.string().describe('The SHA-256 (64 lowercase hex) of the WOFF2 file, already stored: send it in "files" first, or with PUT /assets/files'),
  weight: z.string().describe('"400", or a range such as "100 900" for a variable font'),
  style: z.enum(['normal', 'italic']),
  stretch: z.string().optional().describe('A width range such as "62% 125%", for a font with a width axis. Percentages or a CSS width keyword only'),
  unicodeRange: z.string().optional().describe('The range this file covers, such as "U+0000-00FF,U+0131". Hex ranges only'),
  subset: z.string().optional().describe('A name for the range, such as "latin". Lowercase letters, digits and hyphens'),
});
const font = closed({
  name: z.string().describe('Lowercase letters, digits and hyphens. It becomes assets/<name>.json'),
  kind: z.literal('font'),
  family: z.string().describe('The family name, such as "Figtree". Letters, digits, spaces and hyphens only'),
  fallback: z.enum(['sans', 'serif', 'mono']).describe('The system font shown while this one loads'),
  display: z.enum(['swap', 'optional']).optional().describe('Default swap'),
  licence: z.string(),
  faces: z.array(fontFace).optional().describe('The files. Leave out for a font the site loads itself'),
  loaded: z.literal('site').optional().describe('"site" for a font the site loads itself, such as with its framework\'s font loader. A brand may then name its family with no warning; the registry keeps no files for it'),
  variable: z.string().optional().describe('With loaded "site": the CSS variable the site\'s loader sets to the real font stack, such as "--font-inter"'),
});

const imageVariant = closed({
  file: z.string().describe('The SHA-256 (64 lowercase hex) of the image file, already stored: send it in "files" first, or with PUT /assets/files'),
  width: z.number().int().describe('The width of the file in pixels, so the page keeps room for it'),
  height: z.number().int().describe('The height of the file in pixels'),
});
const image = closed({
  name: z.string().describe('Lowercase letters, digits and hyphens. A page asks for the image by this name. It becomes assets/<name>.json'),
  kind: z.literal('image'),
  variants: z.record(z.string(), imageVariant).describe('variants.default is shown by every brand. A key that is a brand id (such as "b") replaces it for that brand'),
  alt: z.string().optional().describe('The key of a shared word that says what the picture shows, in every language. Give this or decorative, not both'),
  decorative: z.boolean().optional().describe('True when the picture is only decoration, so screen readers skip it'),
  licence: z.string(),
});

const changeShape = {
  recipes: z
    .array(z.union([z.string(), closed({ name: z.string(), as: z.string().optional().describe('Your own name for it') })]))
    .max(MAX_CHANGE_RECIPES)
    .optional()
    .describe('Recipes to register by name, such as ["dialog", { "name": "data-grid", "as": "orders-grid" }]. The registry adds their cards and what they are made with. Never copy a recipe\'s card back'),
  edits: z
    .array(
      closed({
        card: z.string().describe('The page or composite to change'),
        at: z.string().describe('The address from the outline that get shows, such as "0.2.1". "" is the top list'),
        replace: placed.optional(),
        before: placed.optional(),
        after: placed.optional(),
        append: placed.optional().describe('Add as the last child of the block at the address'),
        slot: z.string().optional().describe('With append, for a block with several slots'),
        remove: z.boolean().optional(),
      }),
    )
    .optional()
    .describe('Small changes inside existing pages and composites. Each does one of: replace, before, after, append, remove. Prefer these to sending a whole card'),
  cards: z.array(items).optional().describe('Whole pages or composites, new or replacing one of the same name. A variant set is a card too: { name, kind: "variants", block, purpose, variants: { <name>: { settings: { <setting>: <step> } } } }. A set of looks from another library also says "as": "<name>", and a use then picks "<name>.<variant>", so two libraries may both give "default". Each value is a step of the setting\'s scale, never a colour or a length. It is written to variants/<name>.json, and only a set written this way can be replaced'),
  removeCards: z.array(z.string()).optional(),
  words: z.record(z.string(), z.record(z.string(), z.unknown())).optional().describe('words[language][key] = text. A new key needs its text in every language. null removes a key'),
  remove: closed({
      words: z.array(z.string()).optional().describe('Word keys to remove from every language at once. A word a page still uses is refused'),
      assets: z.array(z.string()).optional().describe('Fonts, icon sets and images to remove, by name. One something still uses is refused. The check names unused ones (IR830)'),
      files: z.array(z.string()).optional().describe('Stored files to remove, by sha256. One a font or an image still names is refused. The check names unused ones (IR831)'),
      brands: z.array(z.string()).optional().describe('Brands to take out. Only the maintainer may (IR907), never the default brand, and not while anything uses it (IR909)'),
      steps: z.record(z.string(), z.array(z.union([z.string(), z.number()]))).optional().describe('steps[scale] = [steps to take out]. Only the maintainer may, and not while anything uses one'),
      regions: z.array(z.string()).optional().describe('Regions to take out. Only the maintainer may, and never the default one'),
    })
    .optional()
    .describe('Things to take out'),
  cleanUp: z.union([z.literal('list'), z.array(z.string())]).optional().describe('The clean-up of unused files, sent alone: "list" gives the stored files nothing has named since they were uploaded and writes nothing; then send their hashes to take those out'),
  languages: z.array(z.string()).optional().describe('Languages to add, such as ["es"]. Give every word in the new language in the same change'),
  regions: z.array(z.string()).optional().describe('Regions to add, such as ["NZ", "AU"]: two capital letters, or the three digits of a wider area such as "419". Dates, money and numbers are written for the region a page is given'),
  defaultRegion: z.union([z.string(), z.null()]).optional().describe('The region a page is written for when nobody gives it one: one of the regions. null for none'),
  content: z.record(z.string(), z.record(z.string(), z.unknown())).optional().describe('content[content key][language] = what a page says, for a page whose content is kept in the definition'),
  brands: z.record(z.string(), z.record(z.string(), z.union([z.string(), z.null()]))).optional().describe('brands[brand]["--setting"] = value. null removes a setting. The brand "shared" is the shared file. A new name, such as "draft-dark", adds a brand when it is sent with every setting the default brand sets (its --palette- values may be its own)'),
  dark: z.record(z.string(), z.record(z.string(), z.union([z.string(), z.null()]))).optional().describe('dark[brand]["--setting"] = value: a brand\'s dark side, only what differs when the reader wants dark. Colours, gradients, shadows and images, with "--color-scheme": "dark". null removes a setting'),
  'more-contrast': z.record(z.string(), z.record(z.string(), z.union([z.string(), z.null()]))).optional().describe('["more-contrast"][brand]["--setting"] = value: what differs for a reader who asks for more contrast. Colours and line widths only, with text at 7 to 1 and edges at 4.5. null removes a setting'),
  'dark.more-contrast': z.record(z.string(), z.record(z.string(), z.union([z.string(), z.null()]))).optional().describe('["dark.more-contrast"][brand]["--setting"] = value: the same for a brand\'s dark side, which it must have'),
  scales: z
    .record(z.string(), closed({ steps: z.array(z.union([z.string(), z.number()])), after: z.record(z.string(), z.union([z.string(), z.number()])).optional(), before: z.record(z.string(), z.union([z.string(), z.number()])).optional() }))
    .optional()
    .describe('scales[scale] = { steps: [new step names], after?: { new: beside } }: new steps for a scale, such as { "space": { "steps": [9] } }. Send the brand setting each step reads in every brand, or in brands.shared, in the same change. To take a step out, use remove.steps'),
  apis: z.record(z.string(), z.union([items, z.null()])).optional().describe('APIs besides the app\'s own backend, by name: { purpose, base: { "$setting": "cms.url" }, headers?, session? }. No address or token is typed in: name a setting or a secret the site gives. A call then says "api". null removes one no call uses. A new place for a visitor\'s login or a secret needs the maintainer'),
  maps: z.record(z.string(), z.union([items, z.null()])).optional().describe('Maps from a call\'s answer to a block\'s shape, by name: { purpose, from: "<call>", shape }. The code is the site\'s own. null removes one no page uses'),
  assets: closed({ iconSets: z.array(iconSet).optional(), fonts: z.array(font).optional(), images: z.array(image).optional() })
    .optional()
    .describe('assets.iconSets = icon sets to register. A brand then picks one with "--icon-set". assets.fonts = font entries, each naming its faces by file hash. assets.images = images and logos, each with a variant per brand and alt text or decorative. Their files go in "files" first, in this call or an earlier one'),
  files: z
    .array(closed({ base64: z.string().describe('The whole file, base64') }))
    .optional()
    .describe('Font (WOFF2) and image (PNG, JPEG, WebP, AVIF, SVG) files to store, each named by the sha256 of its bytes, which the answer gives. They are stored before the rest of the change is checked, so an entry in the same call may name them. A file that is not a font or an image, an SVG that could run script, or a file over the size limit is refused'),
  owners: z.record(z.string(), z.unknown()).optional().describe('Owners of state, by name, each written to state/<owner>.json: { purpose, slices, actions, constraints?, code?, wait? }. Every slice, action and constraint name starts with the owner name, such as cart, cart.draft, cart.add. A constraint names a listed rule, such as { "rule": "min-length", "length": 3 }, and an action says "must": { "<input>": ["<constraint>"] }, with words under "constraint.<name>" or "constraint.<rule>" (find "constraint rules"). null removes an owner'),
  tiers: z.unknown().optional().describe('What state/tiers.json holds, such as { "always": ["session"] }. Only the maintainer (on a project, one of its owners) may send this. null removes the file'),
  state: items.optional().describe('Shared state slices by name, in the old central file. Prefer owners'),
  actions: items.optional().describe('Actions by name, in the old central file. Prefer owners'),
  calls: items.optional().describe('Calls by name. A new place for a visitor\'s login or a secret needs the maintainer'),
  mocks: z.record(z.string(), z.unknown()).optional().describe('Canned answers by call name, standing in for the backend, each written to contract/mock/<call>.json: mocks["team.list"] = the answer as the backend sends it. It is held to what the call returns (IR686), so change "returns" and the answer in one change. A call the definition has, or one this change adds. null removes one. Taking a call out takes its answer with it'),
  formatters: z.record(z.string(), z.unknown()).optional().describe('Formatters of your own by name, written to formatters.json: { purpose, kind, cases, and the settings of its kind }, such as { "purpose": "A distance.", "kind": "unit", "unit": "kilometer", "cases": [{ "value": 5, "language": "en", "gives": "5 km" }] }. find one first. null removes one of yours'),
  helpers: z.record(z.string(), z.unknown()).optional().describe('Helpers of your own by name, with a dot in it. Use find first: one may do this already. helpers["stock.tone"] = { purpose, value, takes, returns, steps: { low: { "@value": "compare", "is": "below", "than": "@args.few" }, tone: { "@steps.low": "match", "to": true, "then": "warning", "else": "success" } }, gives: "@steps.tone", cases: [{ value: 3, args: { few: 5 }, gives: "warning" }] }. Each step is one of the product\'s helpers and reads only @value, @args and the steps above. There is no code. The door runs every case. A page uses it as { "@item.left": "stock.tone", "few": 5 }. For real sums, call a backend. null removes one no page uses'),
  locks: z
    .record(z.string(), z.union([z.record(z.string(), z.string()), z.null()]))
    .optional()
    .describe('The owner\'s locks, written to locks.json: locks[composition]["<handle>.<setting>"] = why it is locked, such as { "select-field": { "choice.tap": "Our forms keep one control height." } }. Each composition given replaces its locks; null lifts them. Only the maintainer (on a project, one of its owners) may send this. A lock a page already breaks is refused'),
};

/** Builds the MCP server for one registry. */
export function mcpServer(registry: Registry, version: string, liveUrl?: string, options: { readOnly?: boolean; signedIn?: boolean; who?: string; maintainer?: boolean; maxAssetBytes?: number; log?: (line: string) => void } = {}): McpServer {
  const server = new McpServer({ name: 'inregister', version });

  server.registerTool(
    'find',
    {
      description: 'Search the shared list of blocks, composites and pages by what you need, such as "download link", and the recipes (ready compositions a site registers, each matching a shadcn/ui or MUI component, such as "dialog" or "Autocomplete"), the api and sign-in recipes (code a site adds to use its own tool or sign-in, such as "GraphQL", "Redux", "Laravel" or "sign in with Microsoft"), and the helpers, which work a value out, such as "tone" or "sort", icon names, for a word such as "trash" or "more", and the brands, scale steps, regions, APIs and maps, for a search that names one or its kind. Use this before building anything: the block may already exist, or a recipe may cover it.',
      // A search is a few words. A long one costs work for every name searched, so it is refused.
      inputSchema: z.object({ query: z.string().max(MAX_QUERY, { error: `A search is at most ${MAX_QUERY} characters. Say what you need in a few words.` }) }),
      annotations: { readOnlyHint: true },
    },
    // The release comes first, so an agent that expects a block this registry lacks can see why.
    async ({ query }) => {
      const recipes = formatRecipes(registry.findRecipes(query), name => ownValue(registry.definition.entries, name) !== undefined);
      // A variant set is not a block, so it is listed apart: the block it is for, and the looks it gives (0063).
      const sets = registry.findVariants(query).filter(set => !registry.recipes.some(recipe => recipe.name === set.name));
      const setLines = sets.length === 0 ? '' : `\n\nVariant sets (read with get, register with kind "variants"):\n${sets.map(set => `- ${set.name}: for ${set.block}, gives ${set.variants.join(', ')}. ${set.purpose}`).join('\n')}`;
      const helpers = registry.findHelpers(query);
      const helperLines = helpers.length === 0 ? '' : `\n\nHelpers, which work a value out (use as { "@<value>": "<name>", ... }, read with get):\n${helpers.map(one => `- ${one.name}${one.own ? ' (this site\'s own)' : ''}: ${one.purpose}${one.takes.length === 0 ? '' : ` Takes ${one.takes.join(', ')}.`}`).join('\n')}`;
      const icons = registry.findIcons(query);
      const iconLines = icons.length === 0 ? '' : `\n\nIcons (write the name where an icon is asked for):\n${icons.join(', ')}`;
      const note = registry.iconNote(query);
      const noteLine = note === '' ? '' : `\n${note}`;
      const codeFound = formatCodeRecipes(registry.findCodeRecipes(query));
      const said = registry.findWords(query);
      const wordLines = said.length === 0 ? '' : `\n\nWords already written (use as "#<key>"):\n${said.map(one => `- ${one.key}: ${JSON.stringify(one.text)}`).join('\n')}`;
      return text(`This registry runs release ${version}.\n${formatFound(registry.find(query))}${recipes === '' ? '' : `\n\n${recipes}`}${codeFound === '' ? '' : `\n\n${codeFound}`}${setLines}${helperLines}${wordLines}${registry.findKinds(query)}${iconLines}${noteLine}`);
    },
  );

  server.registerTool(
    'get',
    {
      description:
        'Read entries of the shared list by name, several at once. For a recipe (a ready composition a site registers): what it matches in shadcn/ui or MUI, how close it measured, and its card. register takes a recipe by name, in "recipes". For an api or sign-in recipe: its purpose, README and files, to add to the code of the site. For a behaviour or a formatter: its card and one use. For a word, by its key: its text in every language, and whether it is the site\'s own or the product\'s. For a helper: its shapes, worked cases and, for one of the site\'s own, its steps. For a block: its card, with its settings, words, slots and events. For a page or composite: its outline, one placed block per line with its address and its own settings and words as they are written, and the words it uses. That is enough to make an edit. With "words": the text of words by key. Generated files are output, not for reading: everything needed is in these answers. With "at" and one name: the placed block at that address with everything inside it.',
      inputSchema: z.object({
        names: z.array(z.string()).optional(),
        words: z.array(z.string()).optional().describe('Look up words instead: a whole key such as "nav.pricing", or a start such as "nav." or "nav.*". Gives the text and the languages that lack it. Use this in place of opening the words file'),
        at: z.string().optional().describe('An address from the outline, such as "0.2.1"'),
        full: z.boolean().optional().describe('For a page or composite: also give the whole card, with its content shape. Rarely needed'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ names = [], words, at, full }) => {
      if (words !== undefined && words.length > 0) {
        const hits = registry.lookWords(words);
        const lines = hits.map(hit => `${hit.key}: ${JSON.stringify(hit.text)}${hit.missing.length === 0 ? '' : ` (no text in ${hit.missing.join(', ')})`}`);
        if (names.length === 0) return text(lines.length === 0 ? `No word matches ${words.map(word => `"${word}"`).join(', ')}.` : lines.join('\n'), lines.length === 0);
        lines.unshift('Words:');
        return text(lines.join('\n'));
      }
      if (names.length === 0) return text('Give names to read, or words to look up.', true);
      const parts = names.map(name => {
        const got = registry.get(name, names.length === 1 ? at : undefined);
        // A recipe is given by its name, whether or not the site has registered it (0062).
        const recipe = at === undefined || names.length > 1 ? registry.recipe(name) : undefined;
        if (recipe !== undefined && (got === undefined || full === true)) return formatRecipe(recipe, got !== undefined);
        const code = at === undefined || names.length > 1 ? registry.codeRecipe(name) : undefined;
        if (code !== undefined && (got === undefined || full === true)) return formatCodeRecipe(code);
        // A word comes last, so it never hides a card, a recipe or anything else of its name.
        const word = got === undefined && (at === undefined || names.length > 1) ? registry.word(name) : undefined;
        if (word !== undefined) return [`${name} (a word, use as "#${name}")`, ...word.map(one => `${one.language}: ${JSON.stringify(one.text)} (${one.product ? 'the product\'s word' : 'this site\'s own'})`)].join('\n');
        if (got === undefined) {
          const near = registry.find(name);
          return `There is no ${at === undefined || names.length > 1 ? `entry called "${name}"` : `placed block at "${at}" in "${name}"`}.${near.found.length === 0 ? '' : `\n${formatFound(near)}`}`;
        }
        if (got.note !== undefined) return formatPart(got, print(got.card));
        const head = `${got.name} (${got.file})${got.locked ? ', from the released library: it can be used, not changed' : registry.outsideRelease(got.name) ? `, registered here, not in release ${version}: a site built on the release cannot draw it` : ''}`;
        // Every use of a block takes print: show, hide or only (0032). The card, or the blocks it is made from, says what a use that says nothing does.
        const note = recipe === undefined ? '' : `\nThis is the ${recipe.name} recipe (0062). It ${matchLine(recipe)}.`;
        const paper = (got.card as { level?: unknown }).level === 'page' || ownValue(registry.definition.entries, got.name) === undefined ? '' : `\nOn paper: ${printDefault(registry.definition, got.name) === 'hidden' ? 'hidden in print' : 'prints'} (a use may say print: show, hide or only)`;
        if (got.outline === undefined) return [`${head}${paper}${note}`, print(got.card).trimEnd()].join('\n');
        const purpose = typeof (got.card as { purpose?: unknown }).purpose === 'string' ? [(got.card as { purpose: string }).purpose] : [];
        if (liveUrl !== undefined && (got.card as { level?: unknown }).level === 'page') purpose.push(`As HTML5: ${liveUrl}/pages/${encodeURIComponent(got.name)}`);
        return [`${head}${paper}${note}`, ...purpose, 'Outline:', got.outline, ...(got.words === undefined ? [] : ['Words it uses:', print(got.words).trimEnd()]), ...(full === true ? [print(got.card).trimEnd()] : [])].join('\n');
      });
      // A formatter may have the name of a block, as "list" does. Both are given.
      if (at === undefined) for (const name of names) if (registry.get(name)?.note === undefined) parts.push(...registry.parts(name).map(part => formatPart(part, print(part.card))));
      return text(parts.join('\n\n'), parts.every(part => part.startsWith('There is no ')));
    },
  );

  // A prompt, not a tool, so the tool list stays at three. The agent still changes the registry only with `register`.
  server.registerPrompt(
    'migrate-finding',
    {
      title: 'Clear one drift finding',
      description: 'Turns one finding from the drift scanner (findings.json) into the steps: find, get, register if needed, edit the code, scan again, check.',
      argsSchema: z.object({
        kind: z.string().describe('The finding kind, such as typed-in-words'),
        file: z.string(),
        line: z.string().describe('The line, as text'),
        what: z.string(),
        instead: z.string(),
      }),
    },
    async args => ({ messages: [{ role: 'user' as const, content: { type: 'text' as const, text: migrationSteps(args) } }] }),
  );

  server.registerPrompt(
    'migrate-screen',
    {
      title: 'Move one screen',
      description: 'Moves one file of a migration work list (left-to-do.md) into the definition: find, get the recipe, register, swap the file over, scan again.',
      argsSchema: z.object({
        file: z.string(),
        parts: z.string().optional().describe('The lines under the file in left-to-do.md. Left out, the steps say to read them there'),
      }),
    },
    async args => ({ messages: [{ role: 'user' as const, content: { type: 'text' as const, text: screenSteps(args) } }] }),
  );

  // A caller who has not shown the key can look, and cannot change anything.
  if (options.readOnly === true) return server;

  server.registerTool(
    'register',
    {
      description:
        'Hand a change to the registry, with any font or image files it needs. It is checked first. If it would add a problem it is refused, nothing is written, and the answer says what is wrong and what to do. If it passes it is written to the definition files and the generated files, so there is no need to try it first or to run the check after. One call can carry several parts, such as new words and the edit that uses them. Use this in place of editing the definition files by hand. It is the one way to write: words, brand settings, blocks, pages. The answer names only the definition files that changed. Do not open generated files to check. Sending a visitor\'s login or a secret to a place it does not go yet needs the maintainer (IR906): when refused for that, ask your person, and send the rest of the change without that part.',
      inputSchema: closed(changeShape),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ files, ...change }) => {
      // A hosted registry lists this tool to everyone, so a tool learns it must sign in. The HTTP door answers an
      // unsigned call with 401 first. This is the second lock.
      if (options.signedIn === false) return text('Sign in first. Nothing was written.', true);
      // Files go through the same door as PUT /assets/files: what a file is comes from its bytes, never from what is said.
      const stored: string[] = [];
      for (const [index, item] of (files ?? []).entries()) {
        const body = item.base64.replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(body) || body.length % 4 !== 0) return text(`Refused file ${index + 1}: it is not base64.${stored.length === 0 ? ' Nothing was written.' : ` Stored before it: ${stored.join(', ')}.`}`, true);
        const added = registry.addAssetFile(new Uint8Array(Buffer.from(body, 'base64')), { ...(options.who === undefined ? {} : { who: options.who }), ...(options.maxAssetBytes === undefined ? {} : { maxBytes: options.maxAssetBytes }) });
        if (!added.accepted) return text(`Refused file ${index + 1}. ${added.message}${stored.length === 0 ? ' Nothing was written.' : ` Stored before it: ${stored.join(', ')}.`}`, true);
        stored.push(`${added.file} (${added.type}${added.created ? '' : ', already stored'})`);
        if (added.created) options.log?.(`mcp: ${options.who ?? 'someone'} stored assets/files/${added.file}.${added.type}`);
      }
      const said = stored.length === 0 ? '' : `Stored ${stored.join(', ')}. Name each by its hash in a font face or an image variant.`;
      if (said !== '' && Object.values(change).every(part => part === undefined)) return text(said);
      const answer = registry.register(change as Change, { ...(options.who === undefined ? {} : { who: options.who }), ...(options.maintainer === true ? { maintainer: true } : {}) });
      if (answer.accepted) options.log?.(`mcp: ${options.who ?? 'someone'} registered version ${answer.version}, writing ${answer.written.join(', ')}`);
      const asked = (change as Change).recipes ?? [];
      if (!answer.accepted) {
        const wired = asked.map(one => (typeof one === 'string' ? one : one.name)).filter(name => registry.recipe(name)?.wiring !== undefined);
        const wiring = wired.length === 0 ? '' : `\nA recipe here is wired with pieces of your own, sent in the same call: get ${wired.map(name => `"${name}"`).join(', ')} shows them.`;
        // What only the maintainer may send, a person can: the tool is told to ask, and to carry on with the rest.
        const ask = answer.problems.some(problem => problem.code === 'IR906') ? '\nFor IR906, ask your person: the maintainer, or on a project one of its owners, sends that part while signed in. Send the rest of the change now without it.' : '';
        return text(`Refused. ${said === '' ? 'Nothing was written.' : `The files stay stored (${stored.join(', ')}); nothing else was written.`}\n${problemLines(answer.problems)}${wiring}${ask}`, true);
      }
      // What each recipe registered takes, so writing a screen with it needs no second read.
      const takes = asked.map(one => (typeof one === 'string' ? one : (one.as ?? one.name))).map(name => formatFound({ query: name, found: registry.find(name).found.filter(item => item.name === name), leftOut: [] }));
      const kept = answer.kept === undefined ? '' : `\nAlready here, so left as they are: ${answer.kept.join(', ')}.`;
      const standing = answer.standing === undefined ? '' : `\nStill wrong where you changed things, from before this change. The check fails until these are put right:\n${problemLines(answer.standing)}`;
      const warnings = `${standing}${kept}${takes.map(one => `\n${one}`).join('')}${answer.problems.length === 0 ? '' : `\nWarnings:\n${problemLines(answer.problems)}`}`;
      // Only the clean-up's list is accepted with nothing written.
      if (answer.written.length === 0 && (change as Change).cleanUp !== undefined) return text(`Nothing was written. ${answer.problems.length === 0 ? 'The clean-up finds no file to take out. A file uploaded before this list was kept is not on it: see IR831 and "remove.files".' : `\n${problemLines(answer.problems)}`}`);
      return text(`Accepted. The registry is at version ${answer.version}. ${said === '' ? '' : `${said} `}Wrote ${answer.written.join(', ')}.${warnings}`);
    },
  );

  return server;
}
