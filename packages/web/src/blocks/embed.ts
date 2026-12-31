import { currentDefinition } from '../defaults.ts';
import { toText } from '../server/to-text.ts';
import { sizeBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';

/** What each setting lets the framed page do. Nothing else is ever given, and moving the page round the frame never is. */
const ALLOWED = { runs: 'allow-scripts allow-same-origin', popups: 'allow-popups', forms: 'allow-forms' } as const;

/** Why an address may not be framed, or undefined when it may: `https:` on a listed host, and not the page's own site. */
export function frameAddressProblem(src: string, hosts: readonly string[], here?: string): string | undefined {
  let address: URL;
  try {
    address = new URL(src);
  } catch {
    return 'is not a full address';
  }
  if (address.protocol !== 'https:') return `starts with "${address.protocol}", and only https: is allowed`;
  if (address.username !== '' || address.password !== '') return 'carries a name or a password';
  if (address.port !== '') return 'names a port of its own';
  if (!hosts.includes(address.hostname)) return hosts.length === 0 ? 'is on a host, and the definition lists no frame hosts' : `is on "${address.hostname}", which the definition does not list in frameHosts`;
  // A frame of the page's own site with its scripts on could take its own sandbox off.
  if (here !== undefined && address.origin === here) return "is on the page's own site";
  return undefined;
}

/**
 * `ir-embed`: another site's content in a sandboxed frame (record 0209). Props: `src`, `ratio`, `round`, `boxwidth`,
 * `boxheight`, `runs`, `fullscreen`, `popups`, `forms`. Text slot: `label` (required).
 *
 * Its address is `https:` on a host in `frameHosts` in inregister.json and never the page's own site. With no label, or an address
 * that may not be framed, nothing is drawn. With none of the four settings the frame may only be looked at.
 * A server's drawing has the frame without its address.
 */
export class IrEmbed extends IrBlock {
  static readonly observedAttributes = ['label', 'src', 'ratio', 'round', 'boxwidth', 'boxheight', 'runs', 'fullscreen', 'popups', 'forms'] as const;

  declare label: string;
  declare src: string;
  declare ratio: string;
  declare round: string;
  declare runs: string;
  declare fullscreen: string;
  declare popups: string;
  declare forms: string;

  #missing(what: 'label' | 'src'): void {
    this.replaceChildren();
    this.dataset.irMissing = what;
  }

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') return this.#missing('label');
    const src = (this.getAttribute('src') ?? '').trim();
    const problem = frameAddressProblem(src, currentDefinition()?.manifest.frameHosts ?? [], globalThis.location?.origin);
    if (problem !== undefined) {
      if (src !== '') console.warn(`InRegisterAi: embed left out a frame whose address ${problem}. Only an https: address on the hosts in frameHosts is framed.`);
      return this.#missing('src');
    }
    delete this.dataset.irMissing;
    const boxWidth = this.space(['boxwidth']);
    const boxHeight = this.space(['boxheight']);
    this.paint(`ir:block ir:min-w-0 ${boxWidth}`.trim());
    sizeBox(this, boxWidth !== '', false);
    let frame = this.inner('iframe');
    const sandbox = Object.entries(ALLOWED).filter(([setting]) => this.flag(setting)).map(([, given]) => given).join(' ');
    const allow = this.flag('fullscreen') ? 'fullscreen' : '';
    // A loaded document keeps what it was let do when it loaded, so a frame that is let do something else is a new one.
    if (frame.hasAttribute('src') && (frame.getAttribute('sandbox') !== sandbox || frame.getAttribute('allow') !== allow)) {
      const fresh = frame.cloneNode(false) as HTMLIFrameElement;
      fresh.removeAttribute('src');
      frame.replaceWith(fresh);
      frame = this.inner('iframe');
    }
    const shape = boxHeight !== '' ? boxHeight : this.hasAttribute('ratio') ? this.looks(['ratio']) : 'ir:aspect-video';
    frame.className = `ir:ir-focus ir:block ir:w-full ir:max-w-full ir:border-0 ${shape} ${this.looks(['round'])}`.trim();
    sizeBox(frame, false, boxHeight !== '');
    // Everything that limits the frame is written before its address, so its first load is already held.
    this.pass(frame, 'title', label);
    frame.setAttribute('sandbox', sandbox);
    frame.setAttribute('allow', allow);
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.setAttribute('loading', 'lazy');
    // A server cannot know the page's own site, so what it draws has no address: the browser checks it and writes it.
    if (toText.now === 0 && frame.getAttribute('src') !== src) frame.setAttribute('src', src);
  }
}

reflect(IrEmbed);
