import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import './i18n';
import { App } from './App';
import './styles.css';
import './design.css';
import './dashboard.css';
import './lifeRecord.css';
import './theme.css';
import './theme-color.css';
import './rtl.css';
import './mobile.css';
import './scale.css';
import { initPwa } from './pwa';
import { initScreenScale } from './screenScale';

initScreenScale();
initPwa();

const root = document.getElementById('root');
if (!root) throw new Error('Root element is missing');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
