import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@rspack/cli';
import { rspack } from '@rspack/core';
import { fontHeadTags } from '../../packages/web/src/server/font-links.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';
import { PAGE_ACCEPT, mockMiddleware } from '../../packages/web/mock/routes.ts';

const isDev = process.env.NODE_ENV !== 'production';
const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** The first screen is brand A unless something else is chosen, so only brand A's fonts are preloaded. The others load when asked for. */
const FIRST_BRAND = 'a';
const definitionFile = here('../../generated/web/definition.json');
if (!existsSync(definitionFile)) throw new Error('generated/web/definition.json is missing. Run `bun run generate` first.');
const fontTags = fontHeadTags((JSON.parse(readFileSync(definitionFile, 'utf8')) as WebDefinition).fonts, FIRST_BRAND);

export default defineConfig({
  mode: isDev ? 'development' : 'production',
  entry: { main: './src/main.tsx' },
  output: { path: here('./dist'), publicPath: '/', clean: true },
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
            jsc: { transform: { react: { runtime: 'automatic', development: isDev } } },
          },
        },
      },
      // The brand stylesheet names its font files by address (`/assets/files/<hash>.woff2`). They are copied into the build below, so the bundler leaves those addresses alone.
      { test: /\.css$/i, type: 'css', parser: { url: false }, use: ['@tailwindcss/webpack'] },
    ],
  },
  plugins: [
    new rspack.HtmlRspackPlugin({ template: './index.html', templateParameters: { fontTags } }),
    // The font files the brand stylesheet asks for, as the generator wrote them, byte for byte.
    new rspack.CopyRspackPlugin({
      patterns: [
        { from: here('../../generated/web/assets'), to: 'assets' },
        // Each owner's code at its stable address, so a page can warm it and load it from the site.
        { from: here('../../generated/web/owners'), to: 'owners', noErrorOnMissing: true },
      ],
    }),
    // The address of the site's registry service, when it is built with one.
    new rspack.DefinePlugin({ 'process.env.INREGISTER_URL': JSON.stringify(process.env.INREGISTER_URL ?? '') }),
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
