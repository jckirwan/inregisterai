/**
 * `migrate capture`: reads a running site, a new input next to findings.json, and writes what it measured.
 * It is kept apart from `draft` and `fix`, which read only findings.json and project files.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { writeBrandDraft } from './brand-draft.ts';
import type { BrandDraft } from './brand-draft.ts';
import { captureInBrowser } from './browser.ts';
import type { Section } from './page.ts';
import { captureReport } from './report.ts';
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
  writeFileSync(join(out, 'capture.md'), captureReport({ sections, styles, brand, folder: p => p }));
  return { out, sections, styles, brand };
}
