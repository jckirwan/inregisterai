import { definition } from '@inregister/web';
import type { BrandId, LanguageId } from '../../../generated/contract/names.ts';

export const BRANDS = ['a', 'b', 'c'] as const satisfies readonly BrandId[];
export const LANGUAGES = ['en', 'es', 'fr'] as const satisfies readonly LanguageId[];

export interface SwitchBarProps {
  readonly brand: BrandId;
  readonly language: LanguageId;
  readonly onBrand: (brand: BrandId) => void;
  readonly onLanguage: (language: LanguageId) => void;
}

const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T => options.find(option => option === value) ?? fallback;

const FIELD = 'rounded border border-neutral-500 bg-white px-2 py-1 text-neutral-900';

/**
 * The site's own small control, pinned to the corner of the screen. It is not a block, so it holds its own few words.
 * On a narrow screen its words are kept for screen readers only, so it covers less of the page.
 * It switches the brand and the language of whatever page is showing. The links between pages are drawn by the system.
 */
export const SwitchBar = ({ brand, language, onBrand, onLanguage }: SwitchBarProps) => (
  <aside aria-label="Brand and language" className="fixed bottom-3 right-3 z-50 flex items-center gap-2 rounded-md border border-neutral-300 bg-white/95 px-2 py-1.5 sm:gap-3 sm:px-3 sm:py-2 font-sans text-sm text-neutral-900 shadow-lg backdrop-blur">
    <label className="flex items-center gap-2">
      <span className="sr-only sm:not-sr-only">Brand</span>
      <select name="brand" value={brand} onChange={event => onBrand(pick(BRANDS, event.target.value, 'a'))} className={FIELD}>
        {BRANDS.map(id => (
          <option key={id} value={id}>
            {definition.manifest.brandNames[id] ?? id}
          </option>
        ))}
      </select>
    </label>
    <label className="flex items-center gap-2">
      <span className="sr-only sm:not-sr-only">Language</span>
      <select name="language" value={language} onChange={event => onLanguage(pick(LANGUAGES, event.target.value, 'en'))} className={FIELD}>
        {LANGUAGES.map(id => (
          <option key={id} value={id}>
            {id}
          </option>
        ))}
      </select>
    </label>
  </aside>
);

SwitchBar.displayName = 'SwitchBar';
