import type { BunPlugin } from 'bun';

/**
 * happy-dom carries a certificate and a test private key, for a server it can stand up to make HTTPS requests from a
 * test. A drawing fetches nothing, so the release is bundled with both empty, and no file of it looks like a leaked key.
 */
export const noTestKey: BunPlugin = {
  name: 'no-test-key',
  setup(build) {
    build.onLoad({ filter: /[\\/]happy-dom[\\/]lib[\\/]fetch[\\/]certificate[\\/]FetchHTTPSCertificate\.js$/ }, () => ({ contents: "export default { cert: '', key: '' };", loader: 'js' }));
  },
};
