import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { FeatureProvider } from './context/FeatureContext';
import installDomTranslateGuard from './utils/domTranslateGuard';
import watchKeyboard from './utils/keyboard';
import { preloadSavedPage, usedChunks } from './utils/lazyWithRetry';
import './utils/installPrompt'; // catch beforeinstallprompt before lazy chunks load
import './index.css';

// Must run before React renders: makes DOM removeChild/insertBefore tolerate the
// text-node swaps that browser / in-app translation performs, which otherwise
// crash React 18 mid-commit — our #1 mobile crash on the homepage. See the util.
installDomTranslateGuard();
watchKeyboard();

// NOTE: PostHog is no longer wired via <PostHogProvider> here. posthog-js (~67 kB
// gzip) was the single largest item in the initial bundle on EVERY page. It is now
// dynamically imported and initialised on first idle by the analytics bus
// (src/services/analytics + AnalyticsBridge), keeping it off the first-paint path.
const start = () => ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <FeatureProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </FeatureProvider>
    </BrowserRouter>
  </React.StrictMode>
);

window.__basUsedChunks = usedChunks; // read by scripts/prerender.mjs
// A prerendered page stays on screen until its own code is here (see preloadSavedPage).
const saved = preloadSavedPage();
if (saved) saved.then(start);
else start();
