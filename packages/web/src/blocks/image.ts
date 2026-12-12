import { currentDefinition } from '../defaults.ts';
import type { WebDefinition, WebImage } from '../definition.ts';
import { IrBlock, reflect } from './base.ts';

/** The words for one language, falling back to the language without its region (`pt` for `pt-BR`), then the default language. */
function wordsFor(definition: WebDefinition, language: string): Readonly<Record<string, unknown>> {
  const words = definition.words;
  return words[language] ?? words[language.split('-')[0] ?? ''] ?? words[definition.manifest.defaultLanguage] ?? {};
}

/**
 * `ir-image`: a registered picture or logo, drawn by name. Props: `name`, `fit`, `ratio`, `round`, `width`.
 *
 * The page names the image; the registry says what file it is, how big it is and what it shows. Nothing else about the
 * picture is on the page: no address, no alt text typed in. A brand that has its own picture of the image shows that one:
 * every picture is drawn, and the brand's stylesheet shows the one it has, so a page drawn on a server is right for
 * every brand. Each picture carries its width and height, so the page keeps room for it while it loads. It never grows
 * wider than the space it is in.
 *
 * What a screen reader says is the image's alt text, from the shared words in the page's language. A decorative image has
 * none and is hidden from screen readers. An image that is not registered, or has no alt text in this language, draws nothing.
 * The block raises `load` and `error` when a picture file arrives or fails.
 */
export class IrImage extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['name', 'fit', 'ratio', 'round', 'width'] as const;

  declare name: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;
  declare width: string;

  protected override update(): void {
    const definition = currentDefinition();
    const name = this.getAttribute('name') ?? '';
    const items = definition?.images?.items;
    const image: WebImage | undefined = items !== undefined && Object.hasOwn(items, name) ? items[name] : undefined;
    if (definition === undefined || image === undefined) {
      this.replaceChildren();
      this.dataset.irMissing = 'name';
      return;
    }
    const word = image.alt === undefined ? undefined : wordsFor(definition, this.language())[image.alt];
    const alt = image.decorative === true ? '' : typeof word === 'string' ? word : '';
    if (image.decorative !== true && alt === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'alt';
      return;
    }
    delete this.dataset.irMissing;
    this.paint(`block min-w-0 ${this.looks(['width'])}`);
    // With a shape or a width the picture fills what it is given and is cropped or fitted by `fit`.
    const shaped = this.hasAttribute('ratio') || this.hasAttribute('width');
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'cover') === 'contain' ? 'object-contain' : 'object-cover';
    const shape = `${shaped ? `w-full ${fit}` : 'h-auto'} ${this.looks(['ratio', 'round'])}`.trim();
    const keys = Object.keys(image.variants);
    this.replaceChildren(
      ...keys.map(key => {
        const variant = image.variants[key];
        const picture = document.createElement('img');
        // With one picture it is always shown. With several, the brand's own stylesheet shows the one the brand has.
        picture.className = keys.length > 1 ? `ir-img-${name}-${key} ${shape} max-w-full` : `block ${shape} max-w-full`;
        picture.alt = alt;
        picture.loading = 'lazy';
        picture.decoding = 'async';
        picture.addEventListener('load', () => this.raise('load', {}));
        picture.addEventListener('error', () => this.raise('error', {}));
        this.pass(picture, 'width', variant?.width);
        this.pass(picture, 'height', variant?.height);
        this.pass(picture, 'src', variant?.url);
        return picture;
      }),
    );
  }
}

reflect(IrImage);
