/** Tokens read from CSS files: colours for advice, and colours and fonts to draw the report in. */
import { readFileSync } from 'node:fs';
import { parseColour } from './colour.ts';
import type { Rgba } from './colour.ts';
import { filesMatching } from './glob.ts';
import type { ReportTheme } from './report.ts';

const CUSTOM_PROPERTY = /(--[\w-]+)\s*:\s*([^;{}]+)/g;

/** `--primary: var(--site-primary, #1d4ed8)` reads a brand and falls back to the site's value, which is what the token is. */
function ownValue(name: string, value: string): string {
  const head = /^var\(\s*(--site-[\w-]+)\s*,\s*/.exec(value);
  return head !== null && ['', '-hsl', '-colour'].some(end => head[1] === `--site-${name.slice(2)}${end}`) && value.endsWith(')') ? value.slice(head[0].length, -1).trim() : value;
}

export interface TokenFiles {
  /** Colour tokens by name. */
  readonly settings: Record<string, string>;
  /** Font tokens by name, such as `--font-sans`. */
  readonly fonts: Record<string, string>;
  readonly files: readonly string[];
}

/**
 * The tokens in the files the patterns match. Within a file the first value of a name wins, so a later
 * `.dark` block does not replace the light theme. Across files a later file wins.
 */
export function readTokenFiles(patterns: readonly string[]): TokenFiles {
  const settings: Record<string, string> = {};
  const fonts: Record<string, string> = {};
  const files = patterns.flatMap(pattern => filesMatching(pattern));
  for (const file of files) {
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
    const seen = new Set<string>();
    CUSTOM_PROPERTY.lastIndex = 0;
    for (let match = CUSTOM_PROPERTY.exec(css); match !== null; match = CUSTOM_PROPERTY.exec(css)) {
      const name = match[1] ?? '';
      const value = ownValue(name, (match[2] ?? '').trim());
      if (seen.has(name)) continue;
      seen.add(name);
      if (parseColour(value) !== null) settings[name] = value;
      else if (/font/i.test(name) && !/size|weight|height|spacing/i.test(name) && !value.includes('var(')) fonts[name] = value;
    }
  }
  return { settings, fonts, files };
}

// ---- the report's theme ------------------------------------------------------------------------------------

function luminance(colour: Rgba): number {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(colour.r) + 0.7152 * channel(colour.g) + 0.0722 * channel(colour.b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

interface Token {
  readonly name: string;
  readonly value: string;
  readonly rgba: Rgba;
}

/** A name that is the token itself, not a variant of it such as `-foreground` or `-muted`. */
const VARIANT = /foreground|-fg\b|muted|subtle|hover|active|disabled|light|soft|border|ring/i;

function firstNamed(tokens: readonly Token[], patterns: readonly RegExp[], fits: (token: Token) => boolean): Token | undefined {
  for (const pattern of patterns) {
    const found = tokens.find(token => pattern.test(token.name) && !VARIANT.test(token.name) && fits(token));
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * Colours and fonts to draw the report in, picked from the scanned codebase's tokens by name.
 * Each colour is kept only when the report stays easy to read with it. With nothing usable, there is no theme.
 */
export function themeFromTokens(tokens: TokenFiles): ReportTheme | undefined {
  const colours: Token[] = [];
  for (const [name, value] of Object.entries(tokens.settings)) {
    const rgba = parseColour(value);
    if (rgba !== null && rgba.a >= 0.99) colours.push({ name, value, rgba });
  }
  // Text and links in the primary colour sit on white. The masthead puts white text on the ink.
  const primary = firstNamed(colours, [/primary/i, /brand/i, /action/i], token => contrast(token.rgba, WHITE) >= 4.5);
  const inkCandidates = colours
    .filter(token => /foreground|text|ink/i.test(token.name) && !/muted|subtle|primary|secondary|accent|destructive|on-|inverse/i.test(token.name))
    .filter(token => contrast(token.rgba, WHITE) >= 7)
    .sort((a, b) => luminance(a.rgba) - luminance(b.rgba));
  const ink = inkCandidates[0];
  const paper = firstNamed(colours, [/background/i, /surface/i, /paper|canvas/i], token => luminance(token.rgba) >= 0.85 && (ink === undefined || contrast(token.rgba, ink.rgba) >= 7));
  // The accent is drawn as text on the ink and as marks next to the primary, so it must stand out from both.
  const inkColour = ink?.rgba ?? { r: 0x11, g: 0x1a, b: 0x33, a: 1 };
  const primaryColour = primary?.rgba ?? { r: 0x24, g: 0x47, b: 0xf9, a: 1 };
  const accent = firstNamed(colours, [/secondary/i, /accent/i, /highlight/i, /warning/i], token => contrast(token.rgba, inkColour) >= 3 && contrast(token.rgba, primaryColour) >= 1.5);
  const font = (patterns: readonly RegExp[]): string | undefined => {
    for (const pattern of patterns) {
      const found = Object.entries(tokens.fonts).find(([name]) => pattern.test(name));
      if (found !== undefined) return found[1];
    }
    return undefined;
  };
  const theme: ReportTheme = {
    ...(primary === undefined ? {} : { primary: primary.value }),
    ...(ink === undefined ? {} : { ink: ink.value }),
    ...(accent === undefined || (primary === undefined && ink === undefined) ? {} : { accent: accent.value }),
    ...(paper === undefined ? {} : { paper: paper.value }),
    ...(() => {
      const heading = font([/font-(?:heading|display|title)/i, /font-(?:sans|body)/i]);
      return heading === undefined ? {} : { headingFont: heading };
    })(),
    ...(() => {
      const body = font([/font-(?:body|sans|base)/i]);
      return body === undefined ? {} : { bodyFont: body };
    })(),
  };
  return Object.keys(theme).length === 0 ? undefined : theme;
}
