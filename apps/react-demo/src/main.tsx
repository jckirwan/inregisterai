import './app.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { stylesReady } from '@inregister/web';
import { Provider } from 'react-redux';
import { registerOwnBlocks } from '../../../generated/web/registered.ts';
import { App } from './App.tsx';
import { store } from './store.ts';
import { followTrial } from './trial.ts';

// Registers the definition's own blocks. Drawing the page defines them, once it has read what a person typed before now.
registerOwnBlocks();
followTrial();

const root = document.getElementById('root');
if (root === null) throw new Error('The page has no #root element.');

const app = (
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>
);

// The build draws each page into its own HTML file (draw-pages.ts), and React takes that over as it stands. What is drawn next
// may need a rule the page's first styles left out, so this waits for the whole stylesheet (0144). The dev server sends an
// empty page.
if (root.firstElementChild === null) createRoot(root).render(app);
else void stylesReady().then(() => hydrateRoot(root, app));
