import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@rspack/cli';
import { rspack } from '@rspack/core';
import type { Compiler } from '@rspack/core';
import { fontHeadTags } from '../../packages/web/src/server/font-links.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';
import { carriedByTheSite, nameOfBrands } from './src/own-address.ts';
import { PAGE_ACCEPT, mockMiddleware } from '../../packages/web/mock/routes.ts';

const isDev = process.env.NODE_ENV !== 'production';
const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** The first screen is brand A unless something else is chosen, so only brand A's fonts are preloaded. The others load when asked for. */
const FIRST_BRAND = 'a';
const definitionFile = here('../../generated/web/definition.json');
if (!existsSync(definitionFile)) throw new Error('generated/web/definition.json is missing. Run `bun run generate` first.');
const definition = JSON.parse(readFileSync(definitionFile, 'utf8')) as WebDefinition;

/**
 * The font and picture files this build carries. Built with a registry, the generator writes their addresses on the registry's
 * origin. The visitor asks this site for them instead: one connection, already open, and the host's own cache.
 */
const carried = readdirSync(here('../../generated/web/assets/files')).sort();
const own = (text: string): string => carriedByTheSite(text, definition.fonts?.base ?? '', carried);

const fontTags = definition.fonts === undefined ? '' : own(fontHeadTags({ ...definition.fonts, base: '' }, FIRST_BRAND));
/** The page asks the registry for its data as soon as its script runs, and by then the connection is open. */
const registryTag = (definition.fonts?.base ?? '') === '' ? '' : `<link rel="preconnect" href="${definition.fonts?.base}" crossorigin>`;
/** The site's icon is its logo, so a new logo is a new icon. `/favicon.ico` is for what asks for that name without reading the page. */
const logo = definition.images?.items['logo']?.variants['default']?.url;
const iconTags = `<link rel="icon" href="/favicon.ico" sizes="32x32">${logo === undefined ? '' : `<link rel="icon" href="${own(logo)}" type="image/svg+xml">`}`;

/**
 * The browsers the atoms' stylesheet works in: it stands on Tailwind 4, which needs these. Left out, the bundler writes for browsers
 * too old to read that stylesheet at all. The stylesheet comes out twice as long, and each time the whole page is styled takes twice
 * as long, about 220 ms and not 100 ms for the atoms page on a slow phone (issue 445).
 */
const BROWSERS = ['chrome >= 111', 'edge >= 111', 'firefox >= 128', 'safari >= 16.4', 'ios_saf >= 16.4'];

/** Points the stylesheet's font and picture addresses at this site, before the files get the names that say what is in them. */
const ownAddresses = {
  name: 'own-addresses',
  apply(compiler: Compiler): void {
    compiler.hooks.thisCompilation.tap(this.name, compilation => {
      compilation.hooks.processAssets.tap({ name: this.name, stage: rspack.Compilation.PROCESS_ASSETS_STAGE_PRE_PROCESS }, assets => {
        for (const name of Object.keys(assets)) if (name.endsWith('.css')) compilation.updateAsset(name, new rspack.sources.RawSource(own(String(assets[name]?.source()))));
      });
    });
  },
};

/**
 * Asks the browser to make all of the site's script ready as it downloads, away from the page. Left to itself it makes each function
 * ready on its first call, and a page that wakes calls nearly all of them in one turn: 222 ms of a slow phone's time on the atoms
 * page, and 163 ms with this, for 1 to 2 MB more memory (issue 445). A browser that does not know the comment passes over it.
 */
const READY_AT_ONCE = '//# allFunctionsCalledOnLoad';
const readyAtOnce = {
  name: 'ready-at-once',
  apply(compiler: Compiler): void {
    compiler.hooks.thisCompilation.tap(this.name, compilation => {
      // After the script is made small, which takes comments out, and before its name is made from what is in it.
      compilation.hooks.processAssets.tap({ name: this.name, stage: rspack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_TRANSFER }, assets => {
        for (const name of Object.keys(assets)) if (/main\..*js$/.test(name)) compilation.updateAsset(name, new rspack.sources.RawSource(`${READY_AT_ONCE}\n${String(assets[name]?.source())}`));
      });
    });
  },
};

export default defineConfig({
  mode: isDev ? 'development' : 'production',
  target: ['web', `browserslist:${BROWSERS.join(', ')}`],
  entry: { main: './src/main.tsx' },
  output: {
    path: here('./dist'),
    publicPath: '/',
    clean: true,
    // A name that says what is in the file, so a browser may keep it for good (`/static/` in vercel.json). index.html is asked for each time.
    ...(isDev ? {} : { filename: 'static/[name].[contenthash].js', cssFilename: 'static/[name].[contenthash].css' }),
  },
  resolve: {
    extensions: ['...', '.ts', '.tsx'],
    // The generated contract files sit outside any package, so their imports are looked up from this app.
    modules: [here('./node_modules'), 'node_modules'],
  },
  module: {
    rules: [
      {
        test: /\.(?:ts|tsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            detectSyntax: 'auto',
            env: { targets: BROWSERS },
            jsc: { transform: { react: { runtime: 'automatic', development: isDev } } },
          },
        },
      },
      // The brand stylesheet names its font files by address (`/assets/files/<hash>.woff2`). They are copied into the build below, so the bundler leaves those addresses alone.
      { test: /\.css$/i, type: 'css', parser: { url: false }, use: ['@tailwindcss/webpack'] },
    ],
  },
  plugins: [
    new rspack.HtmlRspackPlugin({ template: './index.html', templateParameters: { headTags: [fontTags, registryTag, iconTags].join('\n') } }),
    ownAddresses,
    ...(isDev ? [] : [readyAtOnce]),
    // The font files the brand stylesheet asks for, as the generator wrote them, byte for byte.
    new rspack.CopyRspackPlugin({
      patterns: [
        { from: here('./public') },
        { from: here('../../generated/web/assets'), to: 'assets' },
        // Each owner's code at its stable address, so a page can warm it and load it from the site.
        { from: here('../../generated/web/owners'), to: 'owners', noErrorOnMissing: true },
      ],
    }),
    // The address of the site's registry service, when it is built with one, and the name of the brand stylesheet it is built with.
    new rspack.DefinePlugin({ 'process.env.INREGISTER_URL': JSON.stringify(process.env.INREGISTER_URL ?? ''), 'process.env.CARRIED_FILES': JSON.stringify(carried.join(' ')), 'process.env.BUILT_BRANDS': JSON.stringify(nameOfBrands(own(readFileSync(here('../../generated/web/brands.css'), 'utf8')))) }),
  ],
  devServer: {
    port: 4301,
    static: [{ directory: here('../../generated/web') }],
    // Every page route answers with the app, so typing an address or reloading works. The app reads the route from the address.
    historyApiFallback: { htmlAcceptHeaders: [...PAGE_ACCEPT] },
    // The stand-in backend answers the contract's own paths.
    setupMiddlewares: middlewares => {
      middlewares.unshift({ name: 'stand-in-backend', middleware: mockMiddleware() });
      return middlewares;
    },
  },
});
