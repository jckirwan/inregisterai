/**
 * The languages `wordpress/words/<language>.json` has the platform's words for, each with the regions whose spellings are
 * gathered with it. A language not here gets none, so a block that writes a date or a number is drawn by the reader's
 * browser. To add one, add it here and run `bun tools/platform-words/make.ts`.
 */
export const LANGUAGES: Readonly<Record<string, readonly string[]>> = {
  af: [], ar: ['ar-EG', 'ar-SA', 'ar-MA'], bg: [], bn: ['bn-IN'], ca: [], cs: [], cy: [], da: [], de: ['de-AT', 'de-CH'], el: [],
  en: ['en-US', 'en-GB', 'en-AU', 'en-CA', 'en-IN', 'en-IE', 'en-NZ', 'en-ZA'], es: ['es-ES', 'es-MX', 'es-US', 'es-AR', 'es-419'], et: [], eu: [], fa: [], fi: [], fil: [], fr: ['fr-CA', 'fr-CH', 'fr-BE'], ga: [], gl: [],
  he: [], hi: [], hr: [], hu: [], id: [], is: [], it: ['it-CH'], ja: [], ko: [], lt: [], lv: [], mi: [], mr: [], ms: [], mt: [],
  nb: [], nl: ['nl-BE'], nn: [], no: [], pl: [], pt: ['pt-BR', 'pt-PT'], ro: [], ru: [], sk: [], sl: [], sr: ['sr-Latn'], sv: [], sw: [],
  ta: [], te: [], th: [], tr: [], uk: [], ur: [], vi: [], zh: ['zh-CN', 'zh-TW', 'zh-HK', 'zh-Hant'],
};
