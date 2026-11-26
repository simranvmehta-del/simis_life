import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme/fonts.css';
import './theme/tokens.css';
import { colorVarsCss } from './theme/notionColors';
import { seedIfNeeded } from './db/seed';
import { App } from './App';
import { registerSW } from 'virtual:pwa-register';
import { installSyncHooks } from './features/sync/sync';

const style = document.createElement('style');
style.textContent = colorVarsCss();
document.head.appendChild(style);

registerSW({ immediate: true });

// Ask the browser not to evict local data.
navigator.storage?.persist?.().catch(() => {});

seedIfNeeded()
  .catch((e) => console.error('Seeding failed', e))
  .finally(() => {
    installSyncHooks();
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  });
