import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Remove qualquer Service Worker antigo de dev (ex.: workbox) que possa ter ficado
// registrado no navegador nas fases anteriores e esteja servindo HTML em cache.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then(async (registrations) => {
      if (registrations.length === 0) return;
      for (const reg of registrations) {
        await reg.unregister().catch(() => {});
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.location.reload();
    })
    .catch(() => {});
}

// Nota: não usamos `event.preventDefault()` em `vite:preloadError`, porque no Vite
// isso faz o `import()` dinâmico resolver para `undefined` em vez de rejeitar,
// disparando `TypeError: Cannot read properties of undefined (reading 'default')`
// dentro do React.lazy antes do `lazyWithRetry` tentar novamente.
// Qualquer import sob demanda (como o leitor de QR Code) trata suas retentativas
// em `lazyWithRetry` e a recuperação controlada fica centralizada no `ErrorBoundary`.

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
