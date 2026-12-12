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

// Quando uma versão nova é publicada, o navegador pode ter em mãos pedaços antigos
// do aplicativo. Nesse caso o Vite avisa aqui: recarregamos uma vez para pegar a
// versão atual, em vez de mostrar a tela de erro para a pessoa.
const CHUNK_RELOAD_KEY = 'baixometro-chunk-reload';

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  let alreadyRetried = false;
  try {
    alreadyRetried = window.sessionStorage.getItem(CHUNK_RELOAD_KEY) === '1';
  } catch {
    alreadyRetried = false;
  }
  if (alreadyRetried) return;
  try {
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
  } catch {
    // sem sessionStorage: segue com a recarga simples
  }
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Se a página carregou inteira, libera a trava para uma próxima atualização.
window.setTimeout(() => {
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // ignora navegador sem sessionStorage
  }
}, 10000);
