/**
 * The release this runtime belongs to. The release builder writes the same version into the atoms stylesheet
 * (`--ir-release`) and into `web/manifest.json`, so a runtime can tell a sheet of another release (record 0051).
 * Change it here and only here: `packages/release/src/library.ts` reads it.
 */
export const RELEASE_VERSION = '0.13.1';
