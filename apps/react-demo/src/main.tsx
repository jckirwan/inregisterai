import './app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { defineBlocks } from '@inregister/web';
import { Provider } from 'react-redux';
import { App } from './App.tsx';
import { store } from './store.ts';
import { followTrial } from './trial.ts';

// Registers the definition's own blocks and defines every block, before any page is drawn.
defineBlocks();
followTrial();

const root = document.getElementById('root');
if (root === null) throw new Error('The page has no #root element.');

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
