import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { runRecurring } from './actions';
import './styles.css';

// Service worker: la app abre y funciona sin internet, y se actualiza sola.
registerSW({ immediate: true });

// Pide al navegador que no borre los datos si hay poco espacio.
void navigator.storage?.persist?.();

// Genera renta, suscripciones, etc. que hayan vencido desde la última vez.
void runRecurring();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
