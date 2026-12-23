import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { observeTraffic } from './traffic';

/* Tells the stylesheet that pictures drawn by script are on their way. */
document.documentElement.dataset.script = 'on';

const container = document.getElementById('root')!;
const app = (
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Prerendered routes ship real HTML inside #root → hydrate it.
// Dev / unmatched fallback ships an empty #root → client-render it.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}

if (import.meta.env.PROD) observeTraffic();
