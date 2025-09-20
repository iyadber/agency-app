import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './renderer/App';
import './index.css';

// Initialize i18next for internationalization
import './renderer/locales/i18n';

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
); 