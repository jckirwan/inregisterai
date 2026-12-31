/**
 * Cases for a site's own code (0170), in whatever language it is: HTML a block may have, HTML it may not, and the hash of some values. A
 * plugin runs its check over them and must say the same. They hold their own rules and words, so they do not follow a site's definition.
 */
import { createHmac } from 'node:crypto';
import type { BlockCard, Definition } from '../../packages/definition/src/index.ts';
import { savedHtmlRules, savedHtmlWords } from '../../packages/generate/src/saved-html.ts';
import { savedHtmlProblem } from '../../packages/web/src/saved-html.ts';
import { canonicalText, valuesHash } from '../../packages/web/src/values-hash.ts';
import type { HashedValues } from '../../packages/web/src/values-hash.ts';

type Block = Omit<HashedValues, 'language' | 'region'>;
export type DrawBlock = (block: Block, language: string) => string;

const PICTURE = 'https://pictures.example.com/a.png';
const card: Block = { id: 'post-1', block: 'plan-card', props: { plan: { id: 'solo', name: 'Solo & "more" <b>', features: ['One seat', 'Zwei Plätze'] } }, text: { chooseLabel: 'Choose Solo' } };
const form: Block = { id: 'post-2', block: 'case-form', text: { nameLabel: 'Name', companyLabel: 'Company', emailLabel: 'Email', submitLabel: 'Start' } };
const picture: Block = { id: 'post-3', block: 'case-picture', props: { picture: { src: PICTURE, alt: 'A hill' }, to: 'https://site.example/hills' }, text: { label: 'More hills' } };
const wall: Block = { id: 'post-4', block: 'case-wall', props: { separator: 'of' }, slots: { items: [{ place: 'words-1' }] } };

const choice: Block = { id: 'post-6', block: 'case-choice', text: { label: 'Close' } };
const prose: Block = { id: 'post-7', block: 'case-words', props: { words: [{ parts: [{ text: 'Close' }] }, { item: 'bullet', parts: [{ text: 'Close' }] }, { item: 'bullet', depth: 2, parts: [{ text: 'Close' }] }] }, text: { label: 'Close' } };
const screens: Block = { id: 'post-9', block: 'case-screens', props: { gap: '3 lg:5' }, text: { label: 'Close' } };
const notices: Block = { id: 'post-5', block: 'case-notices', text: { label: 'Close' } };
const filled: Block = { id: 'post-8', block: 'case-filled', text: { label: 'Close' } };

/** A composition with what the sample's own do not have: a layout only a stylesheet can say, a style and a place. */
const CASE_WALL = {
  name: 'case-wall', level: 'block', kind: 'composition', purpose: 'A case for a test.', slots: ['items'], props: { type: 'object', properties: { separator: { type: 'string' } } },
  composition: [{ use: 'container', container: 'wall', props: { max: 'full' }, slots: { body: [{ use: 'columns', props: { columns: '1 @md/wall:2' }, slots: { items: [{ use: 'list', props: { kind: 'inline' }, text: { separator: { $bind: 'props.separator' } }, slots: { items: [{ use: 'text', text: { text: { $bind: 'props.separator' } } }] } }, { outlet: 'items' }] } }] } }],
};

/** A picture and a link, each to an address of the block's values. */
export const CASE_PICTURE = {
  name: 'case-picture', level: 'block', kind: 'composition', purpose: 'A case for a test.', props: { type: 'object', properties: { picture: { type: 'object', properties: { src: { type: 'string' }, alt: { type: 'string' } } }, to: { type: 'string' } } }, text: { label: {} },
  composition: [{ use: 'image', props: { picture: { $bind: 'props.picture' } } }, { use: 'outside-link', props: { href: { $bind: 'props.to' } }, text: { label: { $bind: 'text.label' } } }],
};
/** A form with one field of a few lines. */
const CASE_FORM = {
  name: 'case-form', level: 'block', kind: 'composition', purpose: 'A case for a test.', text: { nameLabel: {}, companyLabel: {}, emailLabel: {}, submitLabel: {} },
  composition: [{ use: 'form', slots: { body: [...['nameLabel', 'companyLabel', 'emailLabel'].map(name => ({ use: name === 'emailLabel' ? 'text-area' : 'text-field', props: { name }, text: { [name === 'emailLabel' ? 'placeholder' : 'label']: { $bind: `text.${name}` } } })), { use: 'button', props: { submits: true }, text: { label: { $bind: 'text.submitLabel' } } }] } }],
};
/** Notes fixed in a corner, with a button whose press area is its whole box and a field for a file that fills its own: the classes that move things. */
const CASE_NOTICES = {
  name: 'case-notices', level: 'block', kind: 'composition', purpose: 'A case for a test.', text: { label: {} },
  composition: [{ use: 'stack', props: { look: 'notices' }, slots: { items: [{ use: 'button', props: { cover: true }, text: { label: { $bind: 'text.label' } } }, { use: 'file-field', props: { name: 'file', field: 'file', drawn: true }, text: { button: { $bind: 'text.label' } } }] } }],
};
/** A list to choose from, a table and a drawing: what a browser reads by rules of its own. */
const CASE_CHOICE = {
  name: 'case-choice', level: 'block', kind: 'composition', purpose: 'A case for a test.', text: { label: {}, more: {} },
  composition: [
    { use: 'select', props: { name: 'choice', field: 'choice' }, text: { label: { $bind: 'text.label' } }, slots: { options: [{ use: 'option', props: { value: 'first' }, text: { label: { $bind: 'text.label' } } }] } },
    { use: 'table', text: { caption: { $bind: 'text.label' } }, slots: { headers: [{ use: 'text', text: { text: { $bind: 'text.label' } } }], cells: [{ use: 'text', text: { text: { $bind: 'text.label' } } }] } },
    { use: 'icon', props: { name: 'check' } },
    { use: 'button', text: { label: { $bind: 'text.label' } } },
  ],
};

/** Structured words with lists in them, a note that opens, and a part of its own. */
const CASE_WORDS = {
  name: 'case-words', level: 'block', kind: 'composition', purpose: 'A case for a test.', props: { type: 'object', properties: { words: { type: 'array' } } }, text: { label: {} },
  composition: [
    { use: 'rich-text', props: { value: { $bind: 'props.words' } } },
    { use: 'overlay', text: { label: { $bind: 'text.label' } }, slots: { body: [{ use: 'text', text: { text: { $bind: 'text.label' } } }] } },
    { use: 'text', text: { text: { $bind: 'text.label' } }, part: true },
  ],
};
/** What was once said in a style, and is a class now (#530): a filled stack that is a size container, lines kept, a tick in a tone, a field's look. */
const CASE_FILLED = {
  name: 'case-filled', level: 'block', kind: 'composition', purpose: 'A case for a test.', text: { label: {} },
  composition: [{ use: 'stack', container: true, props: { wash: 'action' }, slots: { items: [
    { use: 'text', props: { clamp: 3, keeplines: true }, text: { text: { $bind: 'text.label' } } },
    { use: 'checkbox', props: { name: 'tick', tone: 'danger' }, text: { label: { $bind: 'text.label' } } },
    { use: 'text-field', props: { name: 'field', look: 'filled' }, text: { label: { $bind: 'text.label' } } },
  ] } }],
};
/** Settings that change with the screen (0040, 0102): a step at a size is a class of its own, and a place at a size is a class and a style. */
const CASE_SCREENS = {
  name: 'case-screens', level: 'block', kind: 'composition', purpose: 'A case for a test.', props: { type: 'object', properties: { gap: { type: 'string' } } }, text: { label: {} },
  composition: [{ use: 'stack', props: { gap: { $bind: 'props.gap' }, align: 'start lg:center', paddinginline: '2-5 sm:3 2xl:6' }, slots: { items: [
    { use: 'text', props: { size: 'small md:body', align: 'center lg:start' }, text: { text: { $bind: 'text.label' } } },
    { use: 'spacer', props: { size: '3 md:6' } },
    { use: 'row', props: { spread: 'start md:apart', gap: 2 }, slots: { items: [{ use: 'text', text: { text: { $bind: 'text.label' } } }] } },
  ] } }],
};
const OWN = { 'case-screens': CASE_SCREENS, 'case-form': CASE_FORM, 'case-notices': CASE_NOTICES, 'case-choice': CASE_CHOICE, 'case-words': CASE_WORDS, 'case-wall': CASE_WALL, 'case-picture': CASE_PICTURE, 'case-filled': CASE_FILLED };
/** A definition with the cases' own compositions in it. */
export const withCases = <T extends { readonly entries: object }>(definition: T): T => ({ ...definition, entries: { ...definition.entries, ...OWN } });

/** A value that is harmless as text, and a script to a parser that ends an element where the check does not. */
const hides = (tag: string): string => `</${tag}><img src=x onerror=alert(1)>`;
/** An atom's own element may stand anywhere, so it is what an attacker has. */
const holder = (tag: string): string => `<ir-button label="${hides(tag)}" data-ir-atom=""></ir-button>`;

/** Turns one good piece of HTML into one that is not, by one change. */
type Change = readonly [name: string, block: Block, from: string | RegExp, to: string];
const CHANGES: readonly Change[] = [
  ['a script', card, '</h4>', '</h4><script>alert(1)</script>'],
  ['an event attribute', card, '<h4 ', '<h4 onclick="alert(1)" '],
  ['an event attribute with a slash for a space', card, '<h4 ', '<h4/onclick="alert(1)" '],
  ['a frame', card, '</h4>', '</h4><iframe src="https://site.example/hills"></iframe>'],
  ['a base address', card, '</h4>', '</h4><base href="https://other.example/">'],
  ['a page that sends itself on', card, '</h4>', '</h4><meta http-equiv="refresh" content="0;url=https://other.example/">'],
  ['HTML inside a drawing', picture, '<img ', '<svg><foreignObject><img src="x"></foreignObject></svg><img '],
  ['a tag in a text area, which a browser reads as text until it ends', { ...form, text: { ...form.text, nameLabel: hides('textarea') } }, /(<textarea[^>]*>)<\/textarea>/, `$1${holder('textarea')}</textarea>`],
  ['a tag in a stylesheet, which a browser reads as text until it ends', { ...notices, text: { label: hides('style') } }, /(<div [^>]*>)/, `$1<style>${holder('style')}</style>`],
  ['a stylesheet that is not closed', wall, '</style>', ''],
  ['a stylesheet with an attribute', wall, '<style>', '<style media="all">'],
  ['a stylesheet in another place', wall, /(<style>.*?<\/style>)(<ir-container [^>]*>)/s, '$2$1'],
  ['a text area that is not closed', form, '</textarea>', ''],
  ...['title', 'noscript', 'noembed', 'noframes', 'xmp', 'template', 'math', 'object', 'plaintext', 'select', 'svg', 'option', 'table'].map((tag): Change => [`a ${tag} that hides a tag in a value`, { ...form, text: { ...form.text, nameLabel: hides(tag) } }, '</form>', `<${tag}>${holder(tag)}</${tag}></form>`]),
  ['a tag in a list to choose from', { ...choice, text: { label: 'Close', more: hides('select') } }, '</select>', `${holder('select')}</select>`],
  ['a text in a list to choose from', choice, '</select>', 'Close</select>'],
  ['a tag in a table, which a browser puts before it', choice, '</table>', '<ir-button label="Close" data-ir-atom=""></ir-button></table>'],
  ['a text in a table, which a browser puts before it', choice, '</table>', 'Close</table>'],
  ['a tag in a drawing', choice, '</svg>', '<ir-button label="Close" data-ir-atom=""></ir-button></svg>'],
  ['words in a shape of a drawing', choice, '</path>', 'Close</path>'],
  ['a shape in a shape that holds none', choice, '</path>', '<path d="M1 1"></path></path>'],
  ['a tag in a shape, which a browser takes out of the drawing', choice, '</path>', '<ir-text data-ir-atom="" data-ir-made="7"><p>Close</p></ir-text></path>'],
  ['a button named by another value than its own', card, '<button type="button"', '<button type="button" aria-label="One seat"'],
  ['a drawing named by a value, though its atom has no name', choice, /<span data-ir-icon="check"/, '<span aria-label="Close" data-ir-icon="check"'],
  ['a button Tab does not stop at', card, '<button type="button"', '<button type="button" tabindex="-1"'],
  ['a button that says it is a tab', card, '<button type="button"', '<button type="button" role="tab"'],
  ['a button that says it is off, though its atom is not', card, '<button type="button"', '<button type="button" aria-disabled="true"'],
  ['a hint in a field that is another value', form, '<input ', '<input placeholder="Company" '],
  ['a section of CDATA', card, '</h4>', '<![CDATA[<img src=x onerror=alert(1)>]]></h4>'],
  ['a document type', card, '</h4>', '<!doctype html></h4>'],
  ['a processing instruction', card, '</h4>', '<?xml version="1.0"?></h4>'],
  ['a closing tag with more in it', card, '</h4>', '</h4 onclick="alert(1)">'],
  ['a button in a button', card, /(<button [^>]*>)/, '$1<button type="button">Choose Solo</button>'],
  ['a cell with no table', card, '</h4>', '</h4><td></td>'],
  ['an item in no list', prose, '<ul', '<li>Close</li><ul'],
  ['an item in an item with no list between, which a browser takes out of the block', prose, /<li>Close(?=<)/, `<li><ir-overlay data-ir-atom=""><div><ir-rich-text data-ir-atom=""><li>Close</li></ir-rich-text></div></ir-overlay>`],
  ...['dl', 'dt', 'dd', 'ruby', 'rt', 'rp', 'nobr', 'menu', 'center', 'font'].map((tag): Change => [`a ${tag}, which a browser ends by a rule of its own`, prose, '</p>', `</p><${tag}>Close</${tag}>`]),
  ['a button with no number, which would stay when the block wakes', card, '</ir-button>', '</ir-button><ir-button data-ir-atom=""><button type="button">Choose Solo</button></ir-button>'],
  ['a heading with no number', card, /<\/div>$/, '<ir-heading data-ir-atom=""><h4>Choose Solo</h4></ir-heading></div>'],
  ['one more button, with a number that is taken', card, '</ir-button>', '</ir-button><ir-button data-ir-atom="" data-ir-made="0"><button type="button">Choose Solo</button></ir-button>'],
  ['a number that is left out', card, 'data-ir-made="1"', 'data-ir-made="99"'],
  ['a number written another way', card, 'data-ir-made="1"', 'data-ir-made="01"'],
  ['a button that is hidden', card, '<ir-button ', '<ir-button hidden="" '],
  ['a button that cannot be pressed', card, '<ir-button ', '<ir-button inert="" '],
  ['a place that is hidden', wall, '<div data-ir-place', '<div hidden="" data-ir-place'],
  ['an address in a setting that holds none', card, 'density="compact"', 'density="javascript:alert(1)"'],
  ['a comment', card, '</h4>', '<!--></h4>'],
  ['a comment that hides an element', card, '</h4>', '</h4><!-- --!><img src=x onerror=alert(1)> -->'],
  ['a value with no quotes', card, '<button type="button"', '<button type=button'],
  ['a value in single quotes', card, '<button type="button"', "<button type='button'"],
  ['an element in capitals', card, '<h4 ', '<H4 '],
  ['an attribute said twice', card, '<button type="button"', '<button type="button" type="submit"'],
  ['a kind of field the drawer does not write', form, 'type="text"', 'type="image"'],
  ['a form that is sent elsewhere', form, /<form /, '<form action="https://other.example/" '],
  ['a button that sends a form elsewhere', form, /<button /, '<button formaction="https://other.example/" '],
  ['an address that runs code', picture, /href="[^"]*"/, 'href="javascript:alert(1)"'],
  ['the same, written with character references', picture, /href="[^"]*"/, 'href="&#106;avascript:alert(1)"'],
  ['the same, with a line break in it', picture, /href="[^"]*"/, 'href="java\nscript:alert(1)"'],
  ['a link to an address that is not a value', picture, /href="[^"]*"/, 'href="https://other.example/"'],
  ['a link that starts with two slashes', picture, /href="[^"]*"/, 'href="//site.example/hills"'],
  ['a picture from an address that is not a value', picture, / src="[^"]*"/, ' src="https://other.example/a.png"'],
  ['a picture from a host that is not listed, though it is a value', { ...picture, props: { ...picture.props, to: 'https://other.example/a.png' } }, / src="[^"]*"/, ' src="https://other.example/a.png"'],
  ['words that are not values', card, 'Choose Solo</', 'Casino bonus</'],
  ['words only a screen reader says that are not values', card, '<button ', '<button aria-label="Casino bonus" '],
  ['words in an atom\'s own setting that are not values', card, 'label="Choose Solo"', 'label="Casino bonus"'],
  ['a part of a value, with the word that matters left out', { ...card, text: { chooseLabel: 'Do not choose Solo' } }, '>Do not choose Solo<', '>choose Solo<'],
  ['a text split over elements, one harmless part in each', card, 'Choose Solo</', '<span>Cas</span><span>ino</span></'],
  ['a character that is not seen', card, 'Choose Solo</', 'Choose\u200b Solo</'],
  ['a mark that turns the direction round', card, 'Choose Solo</', '\u202eoloS esoohC</'],
  ['a mark that is not seen in a number', card, 'Choose Solo</', '1\u202e23</'],
  ['a short word that is not a value', card, 'Choose Solo</', 'No</'],
  ['a layer over the whole page, made only of listed classes', notices, /class="[^"]*ir:fixed[^"]*"/, 'class="ir:fixed ir:absolute ir:inset-0 ir:ir-layer-toast"'],
  ['the same, with one class of its place left out', notices, 'ir:end-(--notice-inset) ', ''],
  ['a class of another atom', notices, 'class="ir:block', 'class="ir:fixed ir:block'],
  ['a step the element does not take', card, '<h4 class="', '<h4 class="ir-gap-4 '],
  ['a class of another element of the same atom', notices, '<button type="button" class="', '<button type="button" class="ir:w-[min(var(--notice-width),calc(100vw-var(--space-4)*2))] '],
  ['a field in a composition that has none', card, '</h4></ir-heading>', '</h4></ir-heading><ir-text-field name="Choose Solo" label="Choose Solo" data-ir-atom=""></ir-text-field>'],
  ['a style that covers the page', wall, 'style="', 'style="position: fixed; '],
  ['a style that fetches', wall, 'style="', 'style="background: url(https://other.example/); '],
  // The very styles the drawer wrote before they were classes. Each is its own, so each says that its list is held to what is written now.
  ['a wash said in a style', filled, /(<ir-stack [^>]*)>/, '$1 style="--color-text: var(--wash-action-text);">'],
  ['a size container said in a style', filled, /(<ir-stack [^>]*)>/, '$1 style="container-type: inline-size;">'],
  ['the lines kept said in a style', filled, /(<p [^>]*)>/, '$1 style="min-height: 3lh;">'],
  ['a tone said in a style', filled, /(<input [^>]*type="checkbox"[^>]*)>/, '$1 style="--color-action: var(--color-danger);">'],
  ["a field's look said in a style", filled, /(<ir-text-field [^>]*)>/, '$1 style="--field-surface: var(--color-surface);">'],
  // A step at a screen size passes only as the atom's own setting says it.
  ['a step at a screen size that is not the one its setting says', screens, 'ir:lg:ir-gap-5', 'ir:lg:ir-gap-6'],
  ['a step at a screen size its setting does not name', screens, 'ir:lg:ir-gap-5', 'ir:lg:ir-gap-5 ir:md:ir-gap-5'],
  ['a step at a screen size on an atom whose setting has one step', screens, 'ir-gap-2', 'ir-gap-2 ir:lg:ir-gap-5'],
  ['the first step of a setting, at a screen size', { ...screens, props: { gap: '5' } }, 'ir-gap-5', 'ir-gap-5 ir:lg:ir-gap-5'],
  ['a screen size there is none of, in the setting too', { ...screens, props: { gap: '3 huge:5' } }, /(<ir-stack class="|<ir-stack [^>]*? class=")/, '$1ir:huge:ir-gap-5 '],
  ['a step the scale does not have, in the setting too', { ...screens, props: { gap: '3 lg:99' } }, 'data-ir-page', 'data-ir-page'],
  ['a setting that never changes with the screen, said as if it did', screens, /(<ir-stack )([^>]*?class=")/, '$1wash="none lg:action" $2ir:lg:ir-wash-action '],
  ['a step at a screen size in another part of the atom', screens, '<p class="', '<p class="ir:lg:ir-gap-5 '],
  ["a step at a screen size on an atom's own tag, where only its words take it", screens, /(<ir-text [^>]*?class="ir:block)"/, '$1 ir:md:ir-size-body"'],
  ['a class of its own at a screen size', screens, 'ir:lg:ir-gap-5', 'ir:lg:fixed'],
  ['a place for a screen size there is none of', screens, '--ir-items-lg', '--ir-items-huge'],
  ['a place for a screen size with another value', screens, /--ir-items-lg: [^;"]*/, '--ir-items-lg: url(https://other.example/)'],
  ['a style with another value', wall, /--ir-separator: [^;]*/, '--ir-separator: url(https://other.example/)'],
  ['words in a style that are not values', wall, /--ir-separator: &quot;[^&]*/, '--ir-separator: &quot;casino'],
  ['a stylesheet with a rule of its own', wall, '</style>', '\nbody{display:none}</style>'],
  ['a stylesheet for another block', wall, /post-4_s1/g, 'post-5_s1'],
  ['a second stylesheet', wall, '</style>', '</style><style>*{display:none}</style>'],
  ['a class of the site', card, '<h4 class="', '<h4 class="site-popup '],
  ['the id of something else on the page', form, / id="post-2_[^"]*"/, ' id="site-header"'],
  ['a label for something else on the page', form, / for="post-2_[^"]*"/, ' for="site-search"'],
  ['another block inside', card, '<h4 ', '<h4 data-ir-block="post-9" '],
  ['the id of another block', card, 'data-ir-block="post-1"', 'data-ir-block="post-9"'],
  ['another composition', card, 'data-ir-page="block:plan-card"', 'data-ir-page="block:signup-form"'],
  ['another language', card, 'lang="en"', 'lang="fr"'],
  ['another element for its own', card, /^<div (.*)<\/div>$/s, '<section $1</section>'],
  ['a setting that is not plain', card, 'density="compact"', 'density="compact&quot;&gt;"'],
  ['a place the block does not have', wall, 'data-ir-place="words-1"', 'data-ir-place="words-2"'],
  ['a place that is filled', wall, /(data-ir-place="words-1"[^>]*>)/, '$1of'],
  ['something before it', card, /^/, 'Solo'],
  ['something after it', card, /$/, 'Solo'],
  ['an element that is not closed', card, /<\/div>$/, ''],
  ['an element closed out of turn', card, '</h4></ir-heading>', '</ir-heading></h4>'],
  ['a control character, though it is in a value', { ...card, text: { chooseLabel: 'Choose Solo\u0001' } }, /^/, ''],
  ['nothing', card, /^.*$/s, ''],
  ['more than a megabyte', card, 'Choose Solo</', `Choose Solo${' '.repeat(1024 * 1024)}</`],
];

/** The addresses of a link that is drawn for each, with the same address as its value: what the drawer leaves out, a site does too. */
const ADDRESSES: readonly (readonly [address: string, passes: boolean])[] = [
  ['https://site.example/hills?a=1&b=2#top', true], ['HTTPS://site.example/', true], ['http://site.example:8080/', true], ['mailto:a@site.example', true], ['tel:+6491234567', true], ['/hills', true], ['#top', true], ['/', true],
  ['javascript:alert(1)', false], ['JavaScript:alert(1)', false], ['data:text/html,a', false], ['vbscript:a', false], ['//other.example/', false], ['/\\other.example/', false], ['https://site.example@other.example/', false], ['https:other.example', false], ['hills', false],
];

export function savedHtmlCases(definition: Definition, draw: DrawBlock): object {
  const names = ['plan-card'];
  const offered = [...names.map(name => definition.entries[name] as BlockCard), ...(Object.values(OWN) as unknown as BlockCard[])];
  const whole = withCases(definition);
  const blocks = [card, form, picture, wall, notices, choice, prose, filled, screens];
  // Only what the cases show, and no address of the sample's, so a change to its words or routes is no change here.
  const shown = blocks.map(block => draw(block, 'en')).join('\n');
  const all = savedHtmlWords(whole, offered, 'en');
  const words = { texts: [...all.texts.filter(text => shown.includes(`>${text}<`) || shown.includes(`"${text}"`)), '{count} of {total}'], platform: ['Jan', 'January', 'km'] };
  const made = savedHtmlRules(whole, offered);
  const rules = { ...made, addresses: { ...made.addresses, own: [] } };
  const why = (block: Block, html: string): string | undefined => savedHtmlProblem({ html, block, language: 'en', rules, words });
  const cases: { name: string; block: Block; html?: string; from?: string; long?: number; passes: boolean; why?: string }[] = [];
  const add = (name: string, block: Block, html: string, passes: boolean): void => {
    const problem = why(block, html);
    if ((problem === undefined) !== passes) throw new Error(`The case "${name}" ${passes ? `does not pass: it ${problem}` : 'passes, and it must not'}.\n${html}`);
    cases.push({ name, block, html, passes, ...(problem === undefined ? {} : { why: problem }) });
  };
  for (const block of blocks) add(`${block.block} as it is drawn`, block, draw(block, 'en'), true);
  for (const [name, block, from, to] of CHANGES) {
    const good = draw(block, 'en');
    const bad = good.replace(from, to);
    if (bad === good && !name.startsWith('a control') && !name.startsWith('a step the scale')) throw new Error(`The case "${name}" changes nothing.\n${good}`);
    // One that is only long is left for a site to make, so the file is not.
    if (bad.length > 1024 * 1024) {
      if (why(block, bad) === undefined) throw new Error(`The case "${name}" passes.`);
    } else add(name, block, bad, false);
  }
  const plain = draw(card, 'en');
  for (const id of ['.*', 'post-1|.*', 'post-1$', '$&', 'Post-1', '1', '', `a${'a'.repeat(64)}`]) add(`an id no block may have: ${id.slice(0, 10)}`, { ...card, id }, plain.replaceAll('post-1', () => id), false);
  const good = draw(picture, 'en');
  for (const [address, passes] of ADDRESSES) add(`a link to ${address}`, { ...picture, props: { ...picture.props, to: address } }, good.replaceAll('https://site.example/hills', address.replaceAll('&', '&amp;')), passes);
  const many = { ...card, props: { plan: { id: 'solo', name: 'Solo', features: Array.from({ length: 201 }, (_, at) => `Seat ${at}`) } } };
  add('a list of more values than are drawn', many, draw(many, 'en'), false);
  /** What is no UTF-8 cannot be written in JSON, so these are in base64. An expression with `u` gives `false` for each, and that is no yes. */
  const [start = '', end = ''] = draw(card, 'en').split('>Choose Solo<');
  const bytes = ([
    ['a byte that starts nothing', [0xff]], ['half a character', [0xc3]], ['a `<` written too long', [0xc0, 0xbc]], ['half of a pair', [0xed, 0xa0, 0x80]], ['a byte past the last character', [0xf5, 0x80, 0x80, 0x80]],
  ] as const).map(([name, bad]) => ({ name: `bad UTF-8: ${name}`, block: card, base64: Buffer.concat([Buffer.from(`${start}>Choose Solo`), Buffer.from(bad), Buffer.from(`<${end}`)]).toString('base64'), passes: false }));
  return { note: 'Written by `bun run saved-html` (0170). Do not edit.', language: 'en', rules, words, cases, bytes };
}

export function valuesHashCases(): object {
  const values: readonly HashedValues[] = [
    { ...card, language: 'en' },
    { ...card, language: 'en', region: 'NZ' },
    { ...form, language: 'fr' },
    { ...wall, language: 'en' },
    { id: 'a', block: 'b', language: 'en' },
    { id: 'a', block: 'b', language: 'en', props: { list: [], object: {}, rows: [{ b: 1, a: [true, false, null] }], number: 0.1, large: 1234567.25, less: -3 } },
    { id: 'a', block: 'b', language: 'en', text: { slash: 'a/b\\c', quotes: '"\'', lines: 'one\ntwo\ttab', markup: '<b>&amp;</b>', far: 'Zwölf 日本 😀 \u2028', control: '\u0001\u001f\u007f' } },
    { id: 'a', block: 'b', language: 'en', props: { Zed: 1, a: 1, 'a-b': 1, aB: 1, a1: 1, '\uffee': 1, '😀': 1 } },
  ];
  return {
    note: 'Written by `bun run saved-html` (0170). Do not edit.',
    cases: values.map(one => ({ values: one, text: canonicalText({ ...one, props: one.props ?? {}, text: one.text ?? {}, slots: one.slots ?? {}, region: one.region ?? '' }), hash: valuesHash(one) })),
  };
}

/** What a site signs before it keeps HTML, and what must not pass for it (0170). Each case is checked with `key`, against the `signature` it has. */
export function signatureCases(): object {
  const key = 'a key for tests only';
  const kept = { site: 1, post: 7, block: 'post-7-1', sender: 'user:3', hash: valuesHash({ ...card, id: 'post-7-1', language: 'en' }), release: '0.24.0', pieces: { 'words:en': '0f1e2d3c4b5a6978', atoms: 'a1b2c3d4e5f60718', 'block:plan-card': '5f0c1d2e3b4a5968' } as Readonly<Record<string, string>>, html: '<div data-ir-block="post-7-1">Zwei Pl\u00e4tze &amp; "more"\nSolo</div>' };
  type Kept = typeof kept;
  /** In the order of their characters, so whoever writes them gets one text. */
  const listed = (pieces: Kept['pieces']): string => Object.entries(pieces).sort(([one], [two]) => (one < two ? -1 : 1)).map(([name, piece]) => `${name}=${piece}`).join(',');
  const textOf = ({ site, post, block, sender, hash, release, pieces, html }: Kept): string => ['inregister-saved-html-2', site, post, block, sender, hash, release, listed(pieces), html].join('\n');
  const signed = (one: Kept, by = key): string => createHmac('sha256', by).update(textOf(one), 'utf8').digest('hex');
  const good = signed(kept);
  const service = { ...kept, sender: 'service' };
  const cases: (Kept & { name: string; signature: string; passes: boolean })[] = [
    { name: 'as it was kept', ...kept, signature: good, passes: true },
    { name: 'from the drawing service', ...service, signature: signed(service), passes: true },
    { name: 'another sender', ...kept, sender: 'user:1', signature: good, passes: false },
    { name: 'the service in place of a person', ...service, signature: good, passes: false },
    { name: 'other HTML', ...kept, html: `${kept.html} `, signature: good, passes: false },
    { name: 'the hash of other values', ...kept, hash: valuesHash({ ...form, language: 'en' }), signature: good, passes: false },
    { name: 'another release, so that old HTML looks new', ...kept, release: '0.24.0', signature: good, passes: false },
    { name: 'another hash for a piece, so that old HTML looks new', ...kept, pieces: { ...kept.pieces, atoms: '0000000000000000' }, signature: good, passes: false },
    { name: 'a piece left out', ...kept, pieces: { atoms: kept.pieces['atoms'] as string }, signature: good, passes: false },
    { name: 'the pieces in another order, which are the same', ...kept, pieces: Object.fromEntries(Object.entries(kept.pieces).reverse()), signature: good, passes: true },
    { name: 'the text of the first version, with no release and no pieces', ...kept, signature: createHmac('sha256', key).update(['inregister-saved-html-1', kept.site, kept.post, kept.block, kept.sender, kept.hash, kept.html].join('\n'), 'utf8').digest('hex'), passes: false },
    { name: 'another block', ...kept, block: 'post-7-2', signature: good, passes: false },
    { name: 'another post', ...kept, post: 8, signature: good, passes: false },
    { name: 'another site of a network', ...kept, site: 2, signature: good, passes: false },
    { name: 'the key of another site, as in an import', ...kept, signature: signed(kept, 'another key'), passes: false },
    { name: 'only a hash, with no key', ...kept, signature: new Bun.CryptoHasher('sha256').update(textOf(kept)).digest('hex'), passes: false },
    { name: 'a signature cut short', ...kept, signature: good.slice(0, 32), passes: false },
    { name: 'no signature', ...kept, signature: '', passes: false },
  ];
  // What another plugin or an import may have left in the place of a text. PHP ends the page with an error where it takes one for a text.
  const { site, post, block, ...stored } = { ...kept, signature: good };
  const wrong: readonly (readonly [string, unknown])[] = [['a list', ['x']], ['nothing', null], ['a number', 7], ['yes', true]];
  const broken = [
    ...(['html', 'hash', 'release', 'sender', 'signature', 'pieces'] as const).flatMap(field => wrong.map(([what, value]) => ({ name: `${what} for the ${field}`, kept: { ...stored, [field]: value } as unknown }))),
    ...(['html', 'hash', 'release', 'sender', 'signature', 'pieces'] as const).map(field => ({ name: `no ${field}`, kept: Object.fromEntries(Object.entries(stored).filter(([name]) => name !== field)) as unknown })),
    ...wrong.map(([what, value]) => ({ name: `${what} for the hash of a piece`, kept: { ...stored, pieces: { ...stored.pieces, atoms: value } } as unknown })),
    ...wrong.map(([what, value]) => ({ name: `${what} for all that was kept`, kept: value })),
    { name: 'a line in the release, so that one part runs into the next', kept: { ...stored, release: '0.24.0\natoms=1' } as unknown },
    { name: 'the name of a piece with a comma in it', kept: { ...stored, pieces: { 'atoms=1,library': 'a1' } } as unknown },
  ].map(one => ({ ...one, site, post, block, passes: false }));
  return { note: 'Written by `bun run saved-html` (0170). Do not edit.', key, broken, cases: cases.map(({ name, ...one }) => ({ name, ...one, text: textOf(one) })) };
}
