import React from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { App } from './App';
import { SessionProvider } from './app/SessionContext';
import './styles.css';

if (Capacitor.isNativePlatform()) {
  document.documentElement.setAttribute('data-native-platform', Capacitor.getPlatform());
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SessionProvider>
      <App />
    </SessionProvider>
  </React.StrictMode>,
);

if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {
      // The app remains usable when service-worker registration is unavailable.
    });
  });
}
