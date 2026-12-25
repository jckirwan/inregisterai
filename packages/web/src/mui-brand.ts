/**
 * Lays a registry's brand over a MUI theme (0099), for the provider the migration writes into a site. MUI is the site's:
 * its `createTheme` is handed in, so the release never depends on it. This entry needs no browser to be imported.
 *
 * The brand holds one `--site-mui-*` setting for each theme value it can follow, the theme path in its name
 * (`--site-mui-palette-primary-main`). Which product setting drives one is data in the brand. A value is laid over the
 * theme only when it differs from the one the brand had at migration, so until then the theme is the site's own.
 */
import { followBrand } from './follow-brand.ts';
import type { ReadSetting } from './follow-brand.ts';

/** `--site-mui-*` name to what the brand said at migration. */
export type MuiValues = Readonly<Record<string, string>>;
/** Gives the theme, or function of an outer theme, with the brand's changes laid over it. */
export type LayTheme = <Theme>(theme: Theme) => Theme;

// MUI's theme is read and built by shape: its types are the site's, at whatever version it has.
type Loose = any;
type Changed = Readonly<Record<string, string | number>>;
type CreateTheme = (...options: Loose[]) => Loose;

const PREFIX = '--site-mui-';

/** A colour as MUI can read it: `#rrggbb` or `rgba()`. The browser works out the rest, such as color-mix or oklch. */
function colour(text: string): string | undefined {
  const paint = document.createElement('canvas').getContext('2d');
  if (!paint) return undefined;
  // From two starting colours, a value the browser refuses gives two answers.
  const [first, second] = ['#000000', '#ffffff'].map(start => {
    paint.fillStyle = start;
    paint.fillStyle = text;
    return String(paint.fillStyle);
  });
  if (first !== second) return undefined;
  if (/^(#|rgb)/.test(first!)) return first;
  paint.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${Math.round((a! / 255) * 1000) / 1000})`;
}

function usable(path: string, value: string | undefined): string | number | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  if (path.startsWith('palette.')) return colour(text);
  if (path === 'typography.fontFamily') return /^[\w\s,'"-]+$/.test(text) ? text : undefined;
  const length = /^(\d*\.?\d+)(px|rem)?$/.exec(text);
  if (!length || (!length[2] && Number(length[1]) !== 0)) return undefined;
  const size = Number(length[1]) * (length[2] === 'rem' ? 16 : 1);
  return path === 'typography.fontSize' && size === 0 ? undefined : size;
}

function changesIn(read: ReadSetting, atMigration: MuiValues): Changed {
  const changed: Record<string, string | number> = {};
  for (const [name, was] of Object.entries(atMigration)) {
    if (!name.startsWith(PREFIX)) continue;
    const path = name.slice(PREFIX.length).replaceAll('-', '.');
    const now = usable(path, read(name));
    const before = usable(path, was);
    if (now !== undefined && before !== undefined && now !== before) changed[path] = now;
  }
  return changed;
}

/** The text styles again, with the new font where they used the theme's, and sizes in step with the body size. */
function retype(type: Loose, family: unknown, size: number | undefined): Loose {
  const ratio = size === undefined ? 1 : size / (type.fontSize || 14);
  const walk = (node: Loose): Loose =>
    Object.fromEntries(
      Object.entries(node).map(([key, value]: [string, Loose]) => {
        if (key === 'fontFamily' && family !== undefined && value === type.fontFamily) return [key, family];
        const rem = key === 'fontSize' && typeof value === 'string' ? /^([\d.]+)rem$/.exec(value) : null;
        if (rem) return [key, `${Number(rem[1]) * ratio}rem`];
        return [key, value && typeof value === 'object' && !Array.isArray(value) ? walk(value) : value];
      }),
    );
  const out = walk(type);
  if (size !== undefined) {
    out.fontSize = size;
    out.pxToRem = (px: number) => type.pxToRem(px * ratio);
  }
  return out;
}

/** The values MUI can work from. It cannot take a var() or a color-mix apart. */
const readable = (values: Record<string, unknown>): Loose =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => typeof value === 'string' && /^(#|rgb|hsl)/.test(value)));

/**
 * A theme with colour schemes, with or without CSS variables. Only the light scheme takes the brand's colours; the corner
 * and the text are one for both schemes. The theme keeps everything else, and MUI still writes its variables itself.
 */
function laySchemes(theme: Loose, changed: Changed, createTheme: CreateTheme): Loose {
  const light = theme.colorSchemes.light?.palette;
  if (!light?.augmentColor) return theme;
  const now: Loose = {};
  const was: Loose = {};
  const next: Loose = { ...light };
  const direct: string[] = [];
  for (const [path, value] of Object.entries(changed)) {
    const [group, key = '', part] = path.split('.');
    if (group !== 'palette') continue;
    if (part === 'main') {
      const made = light.augmentColor({ color: { main: value }, name: key });
      const old = light[key] || {};
      now[key] = { main: made.main, light: made.light, dark: made.dark, contrastText: made.contrastText };
      was[key] = readable({ main: old.main, light: old.light, dark: old.dark, contrastText: old.contrastText });
      next[key] = { ...old, ...now[key] };
      direct.push(`palette-${key}-(main|light|dark|contrastText)`);
    } else {
      if (part) {
        now[key] = { ...now[key], [part]: value };
        was[key] = { ...was[key], ...readable({ [part]: light[key]?.[part] }) };
        next[key] = { ...next[key], [part]: value };
      } else {
        now[key] = value;
        Object.assign(was, readable({ [key]: light[key] }));
        next[key] = value;
      }
      direct.push(`palette-${key}${part ? `-${part}` : ''}`);
    }
  }
  const out: Loose = { ...theme, colorSchemes: { ...theme.colorSchemes, light: { ...theme.colorSchemes.light, palette: next } } };
  if (theme.palette?.mode !== 'dark') out.palette = next;
  const family = changed['typography.fontFamily'];
  const size = changed['typography.fontSize'] as number | undefined;
  if (family !== undefined || size !== undefined) out.typography = retype(theme.typography, family, size);
  const radius = changed['shape.borderRadius'];
  if (radius !== undefined) out.shape = { ...theme.shape, borderRadius: radius };
  if (!theme.generateStyleSheets || !theme.vars) return out;

  // MUI works out many variables from a colour, such as a slider's track. It is asked twice, with the old colour and the
  // new, and what differs is set, unless the site gave that variable a value of its own.
  const variables = (palette?: Loose): Record<string, string> => {
    const found: Record<string, string> = {};
    const walk = (node: Loose, mine: boolean): void => {
      for (const [name, value] of Object.entries(node) as [string, Loose][]) {
        if (value && typeof value === 'object') walk(value, value.colorScheme === 'light');
        else if (mine && name.startsWith('--')) found[name] = String(value);
      }
    };
    const sheets = palette ? createTheme({ cssVariables: { cssVarPrefix: theme.cssVarPrefix }, colorSchemes: { light: { palette } } }).generateStyleSheets() : theme.generateStyleSheets();
    for (const sheet of sheets) walk(sheet, false);
    return found;
  };
  const own = variables();
  const before = variables(was);
  const after = variables(now);
  const mine = direct.length > 0 ? new RegExp(`-(${direct.join('|')})(Channel)?$`) : undefined;
  const set: Record<string, string> = {};
  for (const [name, value] of Object.entries(after)) {
    if (name in own && (mine?.test(name) || (before[name] !== value && own[name] === before[name]))) set[name] = value;
  }
  const corner = /--[\w-]+/.exec(String(theme.vars.shape?.borderRadius ?? ''))?.[0];
  const put = (node: Loose): Loose =>
    Object.fromEntries(
      Object.entries(node).map(([name, value]: [string, Loose]) => {
        if (value && typeof value === 'object') return [name, put(value)];
        if (name === corner && radius !== undefined) return [name, `${radius}px`];
        return [name, node.colorScheme === 'light' && name in set ? set[name] : value];
      }),
    );
  out.generateStyleSheets = () => theme.generateStyleSheets().map(put);
  return out;
}

function lay(theme: Loose, changed: Changed, createTheme: CreateTheme): Loose {
  if (!theme) return theme;
  try {
    if (theme.colorSchemes) return laySchemes(theme, changed, createTheme);
    // A dark theme keeps its own look, since a brand is one look. So does a theme that is not a whole MUI theme.
    if (!theme.palette?.augmentColor || theme.palette.mode === 'dark' || theme.vars) return theme;
    const over: Loose = { palette: {} };
    for (const [path, value] of Object.entries(changed)) {
      const [group, key = '', part] = path.split('.');
      // light, dark and contrastText are worked out again from the new main colour.
      if (part === 'main') over.palette[key] = theme.palette.augmentColor({ color: { main: value }, name: key });
      else if (group === 'palette' && part) over.palette[key] = { ...over.palette[key], [part]: value };
      else if (group === 'palette') over.palette[key] = value;
      else if (group === 'shape') over.shape = { [key]: value };
    }
    const family = changed['typography.fontFamily'];
    const size = changed['typography.fontSize'] as number | undefined;
    if (family !== undefined || size !== undefined) over.typography = retype(theme.typography, family, size);
    return createTheme(theme, over);
  } catch (problem) {
    console.warn('InRegisterAi: the brand could not be laid over the theme.', problem);
    return theme;
  }
}

/**
 * Follows the registry's brand for a MUI theme. `onChange` gets the way to lay the changes over a theme, or `null` when the
 * brand says what it said at migration. Returns the way to stop. On a server it does nothing.
 */
export function followMuiBrand(registry: string, atMigration: MuiValues, createTheme: (...options: never[]) => unknown, onChange: (lay: LayTheme | null) => void): () => void {
  let last = '{}';
  return followBrand(registry, {
    onBrand: read => {
      const changed = changesIn(read, atMigration);
      const text = JSON.stringify(changed);
      if (text === last) return;
      last = text;
      const make = createTheme as CreateTheme;
      onChange(
        text === '{}'
          ? null
          : (<Theme>(theme: Theme): Theme =>
              (typeof theme === 'function' ? (outer: unknown) => lay((theme as (outer: unknown) => unknown)(outer), changed, make) : lay(theme, changed, make)) as Theme),
      );
    },
  });
}
