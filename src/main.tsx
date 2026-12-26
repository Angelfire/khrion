import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { openStorage } from './core/db';
import { registerServiceWorker } from './core/storage';
import './styles.css';

registerServiceWorker();

// the data is read into memory before any store loads (they import it synchronously): see core/db.ts
openStorage()
  .then(() => import('./App'))
  .then(({ App }) =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch((err) => {
    // never start empty on top of data we couldn't read: it would be saved over
    console.error('Khrion: no se pudo abrir', err);
    document.getElementById('root')!.textContent = 'Khrion no pudo abrir tus datos en este navegador. Recarga la página para intentarlo de nuevo.';
  });
