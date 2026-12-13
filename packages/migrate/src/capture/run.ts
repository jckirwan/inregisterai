/**
 * `migrate capture`: reads a running site, a new input next to findings.json, and writes what it measured.
 * It is kept apart from `draft` and `fix`, which read only findings.json and project files.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { writeBrandDraft } from './brand-draft.ts';
import type { BrandDraft } from './brand-draft.ts';
import { loadDefinition } from '../../../definition/src/index.ts';
import { sharedList } from '../../../generate/src/web.ts';
import { librarySharedList } from '../cards.ts';
import { captureInBrowser } from './browser.ts';
import { sectionMap, sectionMapReport } from './map.ts';
import type { RoutePlan } from './map.ts';
import type { Section } from './page.ts';
import { captureReport } from './report.ts';
import { captureSummary } from './summary.ts';
import { buildStyles } from './styles.ts';
import type { StylesFile } from './styles.ts';

export interface SectionsFile {
  readonly formatVersion: 1;
  readonly url: string;
  readonly routes: readonly {
    readonly route: string;
    readonly title: string;
    readonly widths: readonly { readonly width: number; readonly height: number; readonly screenshot: string; readonly sections: readonly Section[] }[];
  }[];
}

export interface CaptureRunOptions {
  readonly url: string;
  readonly routes?: readonly string[];
  readonly widths?: readonly number[];
  readonly out: string;
  readonly base?: string;
  readonly libraryRelease?: string;
  readonly name?: string;
  readonly targetsPerKind?: number;
}

export interface CaptureResult {
  readonly out: string;
  readonly sections: SectionsFile;
  readonly styles: StylesFile;
  readonly brand: BrandDraft;
  /** The suggested blocks for each section, as section-map.md says them. */
  readonly map: readonly RoutePlan[];
}

export const DEFAULT_WIDTHS: readonly number[] = [390, 1440];

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

export async function runCapture(options: CaptureRunOptions): Promise<CaptureResult> {
  const out = resolve(options.out);
  const url = new URL(options.url).toString();
  const routes = options.routes === undefined || options.routes.length === 0 ? ['/'] : [...options.routes];
  const widths = options.widths === undefined || options.widths.length === 0 ? [...DEFAULT_WIDTHS] : [...options.widths];
  mkdirSync(out, { recursive: true });
  const captured = await captureInBrowser({ url, routes, widths, screens: join(out, 'screens'), ...(options.targetsPerKind === undefined ? {} : { targetsPerKind: options.targetsPerKind }) });
  const folder = (path: string): string => relative(out, path);

  const sections: SectionsFile = {
    formatVersion: 1,
    url,
    routes: routes.map(route => {
      const records = captured.pages.filter(p => p.route === route);
      return {
        route,
        title: records[0]?.page.title ?? '',
        widths: records.map(r => ({ width: r.width, height: r.page.height, screenshot: folder(r.screenshot), sections: r.page.sections })),
      };
    }),
  };
  const styles = buildStyles({
    url,
    routes,
    widths,
    pages: captured.pages.map(p => p.page.styles),
    states: captured.states,
    buttons: captured.pages.flatMap(p => p.page.buttons.map(b => ({ ...b, route: p.route, width: p.width }))),
    controls: captured.pages.flatMap(p => p.page.controls.map(c => ({ ...c, route: p.route, width: p.width }))),
  });
  writeFileSync(join(out, 'sections.json'), json(sections));
  writeFileSync(join(out, 'styles.json'), json(styles));

  const brand = writeBrandDraft({
    out: join(out, 'brand'),
    styles,
    fontsLoaded: captured.fontsLoaded,
    ...(options.base === undefined ? {} : { base: options.base }),
    ...(options.libraryRelease === undefined ? {} : { libraryRelease: options.libraryRelease }),
    ...(options.name === undefined ? {} : { name: options.name }),
  });
  // The blocks a section may be drawn with come from the released list when one is named, else the base definition's.
  const released = brand.library === undefined ? undefined : librarySharedList(brand.library);
  const list = released ?? sharedList(loadDefinition(brand.base));
  const map = sectionMap(sections, list);
  writeFileSync(join(out, 'section-map.md'), sectionMapReport(map, released === undefined ? 'the base definition\'s shared list' : 'the released list'));
  writeFileSync(join(out, 'details.md'), captureReport({ sections, styles, brand, folder: p => p }));
  writeFileSync(join(out, 'capture.md'), captureSummary({ sections, styles, brand, map }));
  return { out, sections, styles, brand, map };
}
