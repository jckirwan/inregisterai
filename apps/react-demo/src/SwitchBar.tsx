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

const FIELD = 'ir:rounded ir:border ir:border-neutral-500 ir:bg-white ir:px-2 ir:py-1 ir:text-neutral-900';

/**
 * The site's own small control. It is not a block, so it holds its own few words.
 * On a narrow screen it is a plain row at the top of the page, so it never covers a button or a field.
 * On a wider screen it is pinned to the corner, where there is room beside the page.
 * It switches the brand and the language of whatever page is showing. The links between pages are drawn by the system.
 */
export const SwitchBar = ({ brand, language, onBrand, onLanguage }: SwitchBarProps) => (
  <aside aria-label="Brand and language" className="ir:flex ir:items-center ir:justify-end ir:gap-3 ir:border-b ir:border-neutral-300 ir:bg-white ir:px-3 ir:py-2 ir:font-sans ir:text-sm ir:text-neutral-900 ir:sm:fixed ir:sm:bottom-3 ir:sm:right-3 ir:sm:z-50 ir:sm:rounded-md ir:sm:border ir:sm:bg-white/95 ir:sm:shadow-lg ir:sm:backdrop-blur">
    <label className="ir:flex ir:items-center ir:gap-2">
      <span>Brand</span>
      <select name="brand" value={brand} onChange={event => onBrand(pick(BRANDS, event.target.value, 'a'))} className={FIELD}>
        {BRANDS.map(id => (
          <option key={id} value={id}>
            {definition.manifest.brandNames[id] ?? id}
          </option>
        ))}
      </select>
    </label>
    <label className="ir:flex ir:items-center ir:gap-2">
      <span>Language</span>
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
