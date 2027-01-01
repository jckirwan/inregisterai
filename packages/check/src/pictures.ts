import { childLists, isBind, isPage, isShaped, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { isSitePath } from '@inregister/definition/address';
import { error, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { feedsFor } from './feeds.ts';
import type { Feed } from './feeds.ts';
import { allCards, walkCard } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * Pictures from content (0031) or from a call's answer (0048). The `image` block, and the `lightbox` built on it, draw a
 * registered image by `name`, or a `picture` whose address and alt text come from content or from the answer of a call the
 * page names in its `data`. The address must be a path on this site (0101), or `https:` on a host listed in `pictureHosts`
 * in inregister.json.
 *
 * The check reads every picture in content files. An answer arrives only while the site runs, so the check holds what it
 * can see (the answer's shape has `src` and `alt`, through IR105, and some host is listed) and the block holds the rest at
 * draw time: an address off the list, or blank alt text, draws nothing.
 *
 * IR825 an image is given both `name` and `picture`, or neither
 * IR826 a `picture` is typed in, comes through a helper, or comes from somewhere other than content or a call's answer
 * IR827 a picture in a content file has an address that is not `https:` on a listed host
 * IR828 a picture in a content file has no alt text
 * IR829 `pictureHosts` in inregister.json holds something that is not a plain host name
 * (IR832, a picture from an answer with no hosts listed, is retired: an answer may hold a path on this site, 0101.)
 */

/** The blocks that draw a picture by `name` or `picture`: the image, and the lightbox, which draws an image that opens full size. */
const PICTURE_BLOCKS: readonly string[] = ['image', 'lightbox'];

/** A plain host name in lower case: letters, digits and hyphens, in two or more parts joined by dots. */
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/**
 * Says why a picture's address may not be drawn, or undefined when it may: it must be a full `https:` address with no
 * name or password and no port of its own, on one of `hosts` exactly. The web image block holds the same rule at draw time.
 */
export function pictureAddressProblem(src: string, hosts: readonly string[]): string | undefined {
  let address: URL;
  try {
    address = new URL(src.trim());
  } catch {
    return 'is not a full address';
  }
  if (address.protocol !== 'https:') return `starts with "${address.protocol}", and only https: is allowed`;
  if (address.username !== '' || address.password !== '') return 'carries a name or a password';
  if (address.port !== '') return 'names a port of its own';
  if (!hosts.includes(address.hostname)) return hosts.length === 0 ? 'is on a host, and inregister.json lists no picture hosts' : `is on "${address.hostname}", which is not one of ${quoteList(hosts)}`;
  return undefined;
}

/** Where a bound value comes from: content, a call's answer, or a composite's own setting. */
type Source = 'content' | 'data' | 'props';

/** Where a loop's list comes from, and for content the path into it, with `[]` for every item of a list. */
interface Origin {
  readonly head: Source;
  readonly path: readonly string[] | undefined;
}

/** A loop variable's origin, or undefined when its list comes from somewhere a picture may not. */
export type ContentPath = Origin | undefined;

const SOURCES: readonly string[] = ['content', 'data', 'props'];

interface Use {
  readonly card: Card;
  readonly node: CompositionNode;
  readonly where: string;
  /** Where each loop variable's list comes from in content. */
  readonly loops: Readonly<Record<string, ContentPath>>;
}

/** Works out where a bound path comes from, and where in content it points, following loop variables back to their lists. */
export function contentPath(path: string, loops: Readonly<Record<string, ContentPath>>): { readonly head: string; readonly path: readonly string[] | undefined } {
  const [head = '', ...rest] = path.split('.');
  if (Object.hasOwn(loops, head)) {
    const base = ownValue(loops, head);
    if (base === undefined) return { head, path: undefined };
    return { head: base.head, path: base.path === undefined ? undefined : [...base.path, ...rest] };
  }
  return { head, path: head === 'content' ? rest : undefined };
}

function imageUses(card: Card): Use[] {
  const found: Use[] = [];
  const visit = (nodes: readonly CompositionNode[], where: string, loops: Readonly<Record<string, ContentPath>>): void => {
    nodes.forEach((node, index) => {
      const here = `${where}[${index}]`;
      let inner = loops;
      if (isBind(node.each) && typeof node.as === 'string') {
        const list = contentPath(node.each.$bind, loops);
        const from = !isShaped(node.each) && SOURCES.includes(list.head) ? (list.head as Source) : undefined;
        inner = { ...loops, [node.as]: from === undefined ? undefined : { head: from, path: list.path === undefined ? undefined : [...list.path, '[]'] } };
      }
      if (node.use !== undefined && PICTURE_BLOCKS.includes(node.use)) found.push({ card, node, where: here, loops: inner });
      for (const [slot, children] of childLists(node)) visit(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`, inner);
    });
  };
  visit(card.composition ?? [], `${card.file}: composition`, {});
  return found;
}

/** Every value at a path, going into each item of a list at `[]`. */
export function valuesAt(value: unknown, path: readonly string[]): { readonly value: unknown; readonly at: string }[] {
  let found: { value: unknown; at: string }[] = [{ value, at: '' }];
  for (const step of path) {
    found = found.flatMap(({ value: here, at }) => {
      if (step === '[]') return Array.isArray(here) ? here.map((item, index) => ({ value: item, at: `${at}[${index}]` })) : [];
      if (typeof here !== 'object' || here === null || Array.isArray(here) || !Object.hasOwn(here, step)) return [];
      return [{ value: ownValue(here as Record<string, unknown>, step), at: at === '' ? step : `${at}.${step}` }];
    });
  }
  return found;
}

function checkHosts(definition: Definition, out: Problem[]): void {
  for (const [key, code, example] of [['pictureHosts', 'IR829', 'pictures.example.com'], ['frameHosts', 'IR295', 'maps.example.com']] as const) {
    const hosts = definition.manifest[key];
    if (hosts === undefined) continue;
    const bad = (Array.isArray(hosts) ? hosts : [hosts]).filter(host => typeof host !== 'string' || !HOST.test(host));
    if (!Array.isArray(hosts) || bad.length > 0) {
      out.push(error(code, `"${key}" in inregister.json holds ${bad.length > 0 ? quoteList(bad.map(String)) : 'something that is not a list'}, which ${bad.length === 1 ? 'is' : 'are'} not a plain host name.`, `inregister.json: ${key}`, `List each host exactly, in lower case, such as "${example}": no https://, no port, no path and no * wildcard.`));
    }
  }
}

/** Whether an address written on an embed may be framed, by the rules the atom holds it to. The page's own site is not known here. */
function framed(src: string, hosts: readonly unknown[]): boolean {
  if (!URL.canParse(src)) return false;
  const address = new URL(src);
  return address.protocol === 'https:' && address.username === '' && address.password === '' && address.port === '' && hosts.includes(address.hostname);
}

/**
 * IR296 (warning): an embed whose frame is never drawn: a written address the atom leaves out, or, on a page, an address from
 * a value while `frameHosts` lists no host at all. A warning, since such a card passed before and still draws the rest.
 */
function checkFrames(definition: Definition, out: Problem[]): void {
  const listed: unknown = definition.manifest.frameHosts;
  const hosts = Array.isArray(listed) ? listed : [];
  // A list that is not one of plain host names is IR295's to say, once.
  if (listed !== undefined && (!Array.isArray(listed) || hosts.some(host => typeof host !== 'string' || !HOST.test(host)))) return;
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      if (visit.node.use !== 'embed') return;
      const src = visit.node.props?.['src'];
      const lost = typeof src === 'string' ? !framed(src.trim(), hosts) : isBind(src) && hosts.length === 0 && isPage(card);
      if (!lost) return;
      const why = hosts.length === 0 ? '"frameHosts" in inregister.json lists no host' : 'its address is not an https: address on a host in "frameHosts"';
      out.push(warning('IR296', `"${card.name}" uses an "embed" that draws nothing: ${why}.`, `${visit.where}.props.src`, 'List the host of the address in "frameHosts" in inregister.json, such as "maps.example.com", and write the address with https://.'));
    });
  }
}

export function checkPictures(definition: Definition): Problem[] {
  const out = problemList();
  checkHosts(definition, out);
  checkFrames(definition, out);
  const hosts = (definition.manifest.pictureHosts ?? []).filter(host => typeof host === 'string');
  for (const card of allCards(definition)) {
    for (const use of imageUses(card)) checkUse(definition, use, hosts, out);
  }
  checkHandedOn(definition, feedsFor(definition, (block, name) => name === 'picture' && PICTURE_BLOCKS.includes(block.name), out), hosts, out);
  return out;
}

function checkUse(definition: Definition, use: Use, hosts: readonly string[], out: Problem[]): void {
  const props = use.node.props ?? {};
  const name = props['name'];
  const picture = props['picture'];
  const at = `${use.where}.props`;
  const block = use.node.use ?? 'image';
  // A composition that hands on both of its own settings, such as the lightbox's image, draws whichever one its page gave. The page's
  // use of the composition is held to this same rule, so one is given and the other is not.
  const forwarded = (value: unknown): boolean => isBind(value) && !isShaped(value) && contentPath(value.$bind, use.loops).head === 'props';
  if (forwarded(name) && forwarded(picture)) return;
  if ((name === undefined) === (picture === undefined)) {
    out.push(error('IR825', name === undefined ? `"${use.card.name}" uses "${block}" with neither "name" nor "picture", so there is nothing to draw.` : `"${use.card.name}" gives "${block}" both "name" and "picture". It draws one or the other.`, at, 'Give "name" for a registered image, or bind "picture" to a picture in content, such as { "$bind": "content.photo" }.'));
  }
  if (picture === undefined) return;
  if (!isBind(picture)) {
    out.push(error('IR826', `"${use.card.name}" types a picture straight into "${block}". A picture's address comes from content, never from a page.`, `${at}.picture`, 'Put the picture (its src and alt) in the page\'s content and write "picture": "@content.<field>". In a composition, take the whole picture as one setting, "photo": "picture", write "picture": "@props.photo", and let the page bind it. Or register the image and give its "name".'));
    return;
  }
  const from = contentPath(picture.$bind, use.loops);
  if (isShaped(picture) || !SOURCES.includes(from.head) || (from.head === 'data' && !isPage(use.card))) {
    const how = picture.via !== undefined ? `through the helper "${String(picture.via)}"` : picture.as !== undefined ? `through the formatter "${String(picture.as)}"` : `from "${picture.$bind}"`;
    out.push(error('IR826', `"${use.card.name}" gives "${block}" a picture ${how}. A picture's address may come only from content (0031) or from the answer of a call the page names (0048).`, `${at}.picture`, 'Bind "picture" straight to content or to a call\'s answer, such as { "$bind": "content.photo" } or { "$bind": "data.member.photo" }, with no helper. In a composite, take it in a setting and let the page bind that setting.'));
    return;
  }
  if (from.path !== undefined) checkContent(definition, use.card, from.path, hosts, out);
}

/** IR827 and IR828 on every picture a page's content holds at a path. */
function checkContent(definition: Definition, card: Card, path: readonly string[], hosts: readonly string[], out: Problem[]): void {
  if (!isPage(card) || card.content === undefined || card.content.handedIn === true) return;
  const key = card.content.key;
  for (const language of definition.manifest.languages) {
    const file = `content/${key}.${language}.json`;
    for (const found of valuesAt(ownValue(ownValue(definition.content, key), language), path)) {
      if (typeof found.value !== 'object' || found.value === null) continue;
      const { src, alt } = found.value as { src?: unknown; alt?: unknown };
      const why = typeof src !== 'string' ? 'is missing' : isSitePath(src.trim()) ? undefined : pictureAddressProblem(src, hosts);
      if (why !== undefined) {
        out.push(error('IR827', `The picture at "${found.at}" in the "${language}" content of "${card.name}" has an address that ${why}.`, `${file}: ${found.at}.src`, hosts.length === 0 ? 'Use a path on this site that starts with one "/", add the picture\'s host to "pictureHosts" in inregister.json, or register the image and draw it by name.' : `Use a path on this site that starts with one "/", or an https: address on ${quoteList(hosts)}, or add the host to "pictureHosts" in inregister.json.`));
      }
      if (typeof alt !== 'string' || alt.trim() === '') {
        out.push(error('IR828', `The picture at "${found.at}" in the "${language}" content of "${card.name}" has no alt text.`, `${file}: ${found.at}.alt`, `Add "alt" beside "src": plain words in ${language} that say what the picture shows. A picture from content always has alt text.`));
      }
    }
  }
}

/** The same rules where a page hands a picture from its content to a card that draws it, or draws each of a list of them. */
function checkHandedOn(definition: Definition, feedsOf: (card: Card) => readonly Feed[], hosts: readonly string[], out: Problem[]): void {
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    const visit = (nodes: readonly CompositionNode[], loops: Readonly<Record<string, ContentPath>>): void => {
      for (const node of nodes) {
        let inner = loops;
        if (isBind(node.each) && typeof node.as === 'string') {
          const list = contentPath(node.each.$bind, loops);
          const from = !isShaped(node.each) && SOURCES.includes(list.head) ? (list.head as Source) : undefined;
          inner = { ...loops, [node.as]: from === undefined ? undefined : { head: from, path: list.path === undefined ? undefined : [...list.path, '[]'] } };
        }
        const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
        if (used !== undefined && !isPage(used)) {
          for (const feed of feedsOf(used)) {
            const [name = '', ...rest] = feed.path;
            const value = ownValue(node.props, name);
            if (!isBind(value) || isShaped(value)) continue;
            const from = contentPath(value.$bind, inner);
            if (from.head === 'content' && from.path !== undefined) checkContent(definition, card, [...from.path, ...rest], hosts, out);
          }
        }
        for (const [, children] of childLists(node)) visit(children, inner);
      }
    };
    visit(card.composition ?? [], {});
  }
}
