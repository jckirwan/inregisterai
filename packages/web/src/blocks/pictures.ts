import { currentDefinition } from '../defaults.ts';
import type { WebDefinition, WebImage } from '../definition.ts';

/** The words for one language, falling back to the language without its region (`pt` for `pt-BR`), then the default language. */
function wordsFor(definition: WebDefinition, language: string): Readonly<Record<string, unknown>> {
  const words = definition.words;
  return words[language] ?? words[language.split('-')[0] ?? ''] ?? words[definition.manifest.defaultLanguage] ?? {};
}

function pass(target: Element, name: string, value: string | number | undefined): void {
  if (value === undefined || value === '') target.removeAttribute(name);
  else target.setAttribute(name, String(value));
}

/** What `registeredPictures` gives: the pictures to draw, or why there are none. */
export type Pictures = { readonly pictures: HTMLImageElement[] } | { readonly missing: 'name' | 'alt' };

/**
 * The pictures of a registered image, one for each brand that has its own, each with its size and its alt text in the
 * language given. Shared by every block that draws a registered image (`image`, and pictures inside `rich-text`), so a
 * picture is drawn the same way wherever it appears.
 *
 * With one picture it is always shown. With several, the brand's own stylesheet shows the one the brand has, so a page
 * drawn on a server is right for every brand. `shape` is the classes each picture takes. An image that is not
 * registered, or has no alt text in this language and is not decorative, gives no pictures and says what is missing.
 */
export function registeredPictures(name: string, language: string, shape: string, raise?: (event: 'load' | 'error') => void): Pictures {
  const definition = currentDefinition();
  const items = definition?.images?.items;
  const image: WebImage | undefined = items !== undefined && Object.hasOwn(items, name) ? items[name] : undefined;
  if (definition === undefined || image === undefined) return { missing: 'name' };
  const word = image.alt === undefined ? undefined : wordsFor(definition, language)[image.alt];
  const alt = image.decorative === true ? '' : typeof word === 'string' ? word : '';
  if (image.decorative !== true && alt === '') return { missing: 'alt' };
  const keys = Object.keys(image.variants);
  return {
    pictures: keys.map(key => {
      const variant = image.variants[key];
      const picture = document.createElement('img');
      picture.className = keys.length > 1 ? `ir-img-${name}-${key} ${shape} max-w-full` : `block ${shape} max-w-full`;
      picture.alt = alt;
      picture.loading = 'lazy';
      picture.decoding = 'async';
      if (raise !== undefined) {
        picture.addEventListener('load', () => raise('load'));
        picture.addEventListener('error', () => raise('error'));
      }
      pass(picture, 'width', variant?.width);
      pass(picture, 'height', variant?.height);
      pass(picture, 'src', variant?.url);
      return picture;
    }),
  };
}
