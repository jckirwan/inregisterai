/** The whole site, with each write of `lang` or `dir` on the document kept. Built for the browser by `page-language.test.ts`. */
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

const written: (string | null)[] = [];
Object.assign(window, { process: { env: {} }, written });
new MutationObserver(records => {
  for (const { attributeName } of records) written.push(attributeName);
}).observe(document.documentElement, { attributeFilter: ['lang', 'dir'] });

// After `process` is in place, which the site reads as it starts.
const { registerOwnBlocks } = await import('../../../../generated/web/registered.ts');
const { App } = await import('../../src/App.tsx');
const { store } = await import('../../src/store.ts');
registerOwnBlocks();
createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <App />
  </Provider>,
);
