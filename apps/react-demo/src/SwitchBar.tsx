import { definition } from '@inregister/web';
import { useEffect, useRef } from 'react';
import type { BrandId, LanguageId } from '../../../generated/contract/names.ts';
import { SCHEMES, useOnlySide } from './scheme.ts';
import type { Scheme } from './scheme.ts';

export const BRANDS = ['a', 'b', 'c'] as const satisfies readonly BrandId[];
export const LANGUAGES = ['en', 'es', 'fr'] as const satisfies readonly LanguageId[];

export interface SwitchBarProps {
  readonly brand: BrandId;
  readonly language: LanguageId;
  readonly scheme: Scheme;
  readonly onBrand: (brand: BrandId) => void;
  readonly onLanguage: (language: LanguageId) => void;
  readonly onScheme: (scheme: Scheme) => void;
}

const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T => options.find(option => option === value) ?? fallback;

const FIELD = 'ir:rounded ir:border ir:border-neutral-500 ir:bg-white ir:px-2 ir:py-1 ir:text-neutral-900';

/** The words of the theme picker. `auto` follows the device. */
const SCHEME_WORDS: Readonly<Record<Scheme, string>> = { auto: 'Auto', light: 'Light', dark: 'Dark' };

/**
 * The site's own small control. It is not a block, so it holds its own few words.
 * On a narrow screen it is a plain row at the top of the page, so it never covers a button or a field.
 * On a wider screen it is pinned to the corner, where there is room beside the page.
 * It switches the brand, the language and the light or dark theme of whatever page is showing. The links between pages are drawn by the system.
 */
export const SwitchBar = ({ brand, language, scheme, onBrand, onLanguage, onScheme }: SwitchBarProps) => {
  const bar = useRef<HTMLElement>(null);
  // The build draws this bar, so a person can pick before React is here. A pick made then is told again, as if made now.
  useEffect(() => {
    const shown: Readonly<Record<string, string>> = { brand, language, scheme };
    for (const select of bar.current?.querySelectorAll('select') ?? []) {
      if (!select.disabled && select.value !== shown[select.name]) select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    // Once, when React takes the bar over.
  }, []);
  return (
    <aside ref={bar} aria-label="Brand, language and theme" className="ir:flex ir:flex-wrap ir:items-center ir:justify-end ir:gap-3 ir:border-b ir:border-neutral-300 ir:bg-white ir:px-3 ir:py-2 ir:font-sans ir:text-sm ir:text-neutral-900 ir:sm:fixed ir:sm:bottom-3 ir:sm:left-3 ir:sm:z-50 ir:sm:rounded-md ir:sm:border ir:sm:bg-white/95 ir:sm:shadow-lg ir:sm:backdrop-blur">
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
      <ThemePicker brand={brand} scheme={scheme} onScheme={onScheme} />
    </aside>
  );
};

/** A brand that has one side only says which, and there is nothing to pick. What was picked is kept for the next brand. */
const ThemePicker = ({ brand, scheme, onScheme }: Pick<SwitchBarProps, 'brand' | 'scheme' | 'onScheme'>) => {
  const only = useOnlySide(brand);
  return (
    <label className="ir:flex ir:items-center ir:gap-2">
      <span>Theme</span>
      {only === undefined ? (
        <select name="scheme" value={scheme} onChange={event => onScheme(pick(SCHEMES, event.target.value, 'auto'))} className={FIELD}>
          {SCHEMES.map(id => (
            <option key={id} value={id}>
              {SCHEME_WORDS[id]}
            </option>
          ))}
        </select>
      ) : (
        <select name="scheme" disabled className={FIELD}>
          <option>{`Always ${only}`}</option>
        </select>
      )}
    </label>
  );
};

ThemePicker.displayName = 'ThemePicker';

SwitchBar.displayName = 'SwitchBar';
