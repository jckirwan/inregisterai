import { fileURLToPath } from 'node:url';
import { defineConfig } from '@rspack/cli';
import { rspack } from '@rspack/core';
import { PAGE_ACCEPT, mockMiddleware } from '../../packages/web/mock/routes.ts';

const isDev = process.env.NODE_ENV !== 'production';
const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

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
      { test: /\.css$/i, type: 'css', use: ['@tailwindcss/webpack'] },
      { test: /\.woff2$/i, type: 'asset/resource' },
    ],
  },
  plugins: [
    new rspack.HtmlRspackPlugin({ template: './index.html' }),
    // The address of the site's registry service, when it is built with one.
    new rspack.DefinePlugin({ 'process.env.INREGISTER_URL': JSON.stringify(process.env.INREGISTER_URL ?? '') }),
  ],
  devServer: {
    port: 4301,
    // Every page route answers with the app, so typing an address or reloading works. The app reads the route from the address.
    historyApiFallback: { htmlAcceptHeaders: [...PAGE_ACCEPT] },
    // The stand-in backend answers the contract's own paths.
    setupMiddlewares: middlewares => {
      middlewares.unshift({ name: 'stand-in-backend', middleware: mockMiddleware() });
      return middlewares;
    },
  },
});
