import { ownValue } from './own.ts';
import { settingsWith } from './icons.ts';
import { childLists, isBind } from './types.ts';
import type { CompositionNode, Definition } from './types.ts';

/** The file types an image may be, as the extension a stored file carries. */
export const IMAGE_TYPES = ['png', 'jpg', 'webp', 'avif', 'svg'] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

/** The extensions an asset file may carry: a font, or an image. */
export const ASSET_EXTENSIONS: readonly string[] = ['woff2', ...IMAGE_TYPES];

/** The name of a stored asset file: the SHA-256 of its bytes in lower case hex, a dot, and its type. */
export const ASSET_FILE = /^([0-9a-f]{64})\.(woff2|png|jpg|webp|avif|svg)$/;

const MIME: Readonly<Record<ImageType, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
};

/** The content type a stored file is served as. */
export function assetMime(extension: string): string | undefined {
  if (extension === 'woff2') return 'font/woff2';
  return Object.hasOwn(MIME, extension) ? MIME[extension as ImageType] : undefined;
}

const at = (bytes: Uint8Array, index: number): number => bytes[index] ?? -1;
const text = (bytes: Uint8Array, from: number, to: number): string => String.fromCharCode(...bytes.subarray(from, to));

/**
 * What an image is, found from its bytes alone: never from its name or the type a sender claims. SVG is text, so it is
 * the one type with no fixed first bytes: it must open (after a byte order mark and spaces) with `<svg`, `<?xml` or `<!--`.
 */
export function sniffImage(bytes: Uint8Array): ImageType | undefined {
  if (bytes.length >= 8 && text(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (bytes.length >= 3 && at(bytes, 0) === 0xff && at(bytes, 1) === 0xd8 && at(bytes, 2) === 0xff) return 'jpg';
  if (bytes.length >= 12 && text(bytes, 0, 4) === 'RIFF' && text(bytes, 8, 12) === 'WEBP') return 'webp';
  if (bytes.length >= 12 && text(bytes, 4, 8) === 'ftyp' && ['avif', 'avis'].includes(text(bytes, 8, 12))) return 'avif';
  const head = text(bytes, 0, Math.min(bytes.length, 512)).replace(/^﻿|^\xEF\xBB\xBF/, '').trimStart();
  return /^(<svg[\s>]|<\?xml[\s]|<!--)/i.test(head) && /<svg[\s>]/i.test(text(bytes, 0, Math.min(bytes.length, 4096))) ? 'svg' : undefined;
}

/** The only elements an SVG image may use. Compared in lower case. */
export const SVG_ELEMENTS: readonly string[] = [
  'svg', 'g', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'defs', 'lineargradient', 'radialgradient', 'stop',
  'clippath', 'mask', 'title', 'desc', 'symbol', 'use', 'pattern',
];

const TAG = /^<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=\/>"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/;
const ATTRIBUTE = /([^\s=\/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;

/** An attribute value may point only at a part of this same drawing: `url(#id)`, never an address. */
function badValue(value: string): boolean {
  if (/&|\\|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return true;
  if (/javascript:|data:|vbscript:|expression\(|@import/i.test(value)) return true;
  for (const match of value.matchAll(/url\(\s*([^)]*)\)/gi)) if (!/^\s*["']?#[\w.:-]+["']?\s*$/.test(match[1] ?? '')) return true;
  return false;
}

/**
 * The first thing in an SVG that could carry script, run something, or reach outside the drawing, in plain words; or
 * `undefined` when it is clean. It is refused, never cleaned, so no parser has to be trusted to strip anything: the
 * file is read as a short list of drawing elements and attributes, and anything else is a reason to refuse it.
 */
export function unsafeSvg(bytes: Uint8Array): string | undefined {
  let source = new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/^﻿/, '');
  if (source.includes('\u0000')) return 'is not text';
  // An XML declaration is allowed only as the very first thing in the file, and only as `<?xml` and a space. Anything
  // else that starts `<?`, such as `<?xml-stylesheet ...?>`, stays in and is refused below, because the stored file keeps it.
  const declaration = /^<\?xml\s([^<>?]*)\?>/.exec(source);
  if (declaration !== null) {
    const encoding = /encoding\s*=\s*["']([^"']*)["']/i.exec(declaration[1] ?? '');
    if (encoding !== null && (encoding[1] ?? '').toLowerCase() !== 'utf-8') return `declares the encoding "${encoding[1]}", but only UTF-8 is read`;
    source = source.slice(declaration[0].length);
  }
  // Comments hold nothing that runs, but they hide markup from a reader, so they are taken out before reading.
  // One pass from left to right, so the time grows with the size of the file, not with its size times its comments.
  const kept: string[] = [];
  let from = 0;
  for (;;) {
    const start = source.indexOf('<!--', from);
    if (start === -1) {
      kept.push(source.slice(from));
      break;
    }
    const end = source.indexOf('-->', start + 4);
    if (end === -1) return 'has a comment that never ends';
    // A comment must be well formed as XML. A malformed one is read differently by different readers, which can hide markup.
    const body = source.slice(start + 4, end);
    if (body.includes('--') || body.startsWith('>') || body.startsWith('->') || body.endsWith('-')) return 'has a comment that is not well formed';
    kept.push(source.slice(from, start), ' ');
    from = end + 3;
  }
  source = kept.join('');
  const stack: string[] = [];
  let seenRoot = false;
  let rest = source;
  while (rest.length > 0) {
    const open = rest.indexOf('<');
    if (open === -1) break;
    const between = rest.slice(0, open);
    // Text between elements is allowed only as words; the entities that could build markup are not.
    if (between.includes('&')) return 'has an entity (&), which could build markup';
    rest = rest.slice(open);
    if (rest.startsWith('<!') || rest.startsWith('<?')) return rest.startsWith('<!DOCTYPE') || rest.startsWith('<!doctype') ? 'has a DOCTYPE, which can define entities' : rest.startsWith('<![CDATA[') ? 'has a CDATA section' : 'has a declaration or instruction it may not have';
    const tag = TAG.exec(rest);
    if (tag === null) return 'has markup that cannot be read as drawing elements';
    const closing = tag[1] === '/';
    const name = (tag[2] as string).toLowerCase();
    const bare = name.includes(':') ? name.slice(name.indexOf(':') + 1) : name;
    if (name.includes(':') && !SVG_ELEMENTS.includes(bare)) return `uses the element "${tag[2]}"`;
    if (!SVG_ELEMENTS.includes(bare)) return name === 'script' ? 'has a <script>, which could run code' : name === 'foreignobject' ? 'has a <foreignObject>, which can hold a web page' : name === 'style' ? 'has a <style>, which can reach outside the drawing' : `uses the element "${tag[2]}"`;
    if (closing) {
      if (stack.pop() !== name) return 'has elements that do not close in order';
    } else {
      if (stack.length === 0) {
        if (seenRoot || bare !== 'svg') return 'does not start with one <svg>';
        seenRoot = true;
      }
      for (const attribute of (tag[3] ?? '').matchAll(ATTRIBUTE)) {
        const key = (attribute[1] as string).toLowerCase();
        const value = attribute[2] ?? attribute[3] ?? '';
        if (key.startsWith('on')) return `has the event attribute "${attribute[1]}", which runs code`;
        if (key.startsWith('xmlns')) {
          if (value !== '' && value !== 'http://www.w3.org/2000/svg' && value !== 'http://www.w3.org/1999/xlink') return `declares the namespace "${value}"`;
          continue;
        }
        if (key === 'href' || key.endsWith(':href')) {
          if (!/^#[\w.:-]+$/.test(value)) return `has "${attribute[1]}" pointing outside the drawing`;
          continue;
        }
        if (key === 'src') return `has "${attribute[1]}", which reaches outside the drawing`;
        if (badValue(value)) return `has the value "${value.slice(0, 40)}" in "${attribute[1]}", which can reach outside the drawing or run code`;
      }
      if (tag[4] !== '/') stack.push(name);
    }
    rest = rest.slice(tag[0].length);
  }
  if (!seenRoot) return 'has no <svg>';
  if (stack.length > 0) return 'has elements that are not closed';
  return undefined;
}

/** Every image name typed into a setting with the format `image`, in every page and composite, with where it was found. */
export function imageUses(definition: Definition): { readonly card: string; readonly file: string; readonly name: string | undefined }[] {
  const found: { card: string; file: string; name: string | undefined }[] = [];
  const imageSettings = settingsWith(setting => setting.format === 'image');
  for (const card of Object.values(definition.entries)) {
    const visit = (nodes: readonly CompositionNode[]): void => {
      for (const node of nodes) {
        const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
        for (const prop of imageSettings(used)) {
          if (ownValue(node.props, prop) === undefined) continue;
          const value = ownValue(node.props, prop);
          found.push({ card: card.name, file: card.file, name: typeof value === 'string' && !isBind(value) ? value : undefined });
        }
        for (const [, children] of childLists(node)) visit(children);
      }
    };
    visit(card.composition ?? []);
  }
  return found;
}
