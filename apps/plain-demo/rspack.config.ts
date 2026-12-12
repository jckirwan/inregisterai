import { fileURLToPath } from 'node:url';
import { defineConfig } from '@rspack/cli';
import { rspack } from '@rspack/core';
import { PAGE_ACCEPT, htmlFileFor, mockMiddleware, pageRoutes } from '../../packages/web/mock/routes.ts';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** One HTML file per page in the definition, the way a server would send one page per address. */
const PAGES = pageRoutes().map(route => ({ route, filename: htmlFileFor(route) }));

export default defineConfig({
  entry: { main: './src/main.ts' },
  output: { path: here('./dist'), publicPath: '/', clean: true },
  resolve: { extensions: ['...', '.ts'] },
  module: {
    rules: [
      { test: /\.ts$/, exclude: /node_modules/, use: { loader: 'builtin:swc-loader', options: { detectSyntax: 'auto' } } },
      { test: /\.css$/i, type: 'css', use: ['@tailwindcss/webpack'] },
    ],
  },
  plugins: [
    ...PAGES.map(page => new rspack.HtmlRspackPlugin({ template: './page.html', filename: page.filename, templateParameters: { route: page.route } })),
    // Each owner's code at its stable address, so a page can warm it and load it from the site.
    new rspack.CopyRspackPlugin({ patterns: [{ from: here('../../generated/web/owners'), to: 'owners', noErrorOnMissing: true }] }),
  ],
  devServer: {
    port: 4302,
    // Each page route answers with its own HTML file, with or without a slash at the end. Any other page address gets the root page.
    historyApiFallback: {
      htmlAcceptHeaders: [...PAGE_ACCEPT],
      rewrites: PAGES.filter(page => page.route !== '/').map(page => ({ from: new RegExp(`^${page.route}/?$`), to: `/${page.filename}` })),
    },
    // The stand-in backend answers the contract's own paths.
    setupMiddlewares: middlewares => {
      middlewares.unshift({ name: 'stand-in-backend', middleware: mockMiddleware() });
      return middlewares;
    },
  },
});
