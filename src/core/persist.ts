import { createJSONStorage, persist as zustandPersist, type StateStorage } from 'zustand/middleware';
import { toast, toastManager } from './toast';

/**
 * zustand's `persist`, plus one thing it doesn't do: keep every open Khrion in step.
 *
 * Each tab (and, on desktop, the installed app next to a browser tab: same origin, same storage)
 * holds its own copy in memory and writes a whole store at a time, so without this the last tab to
 * save silently wiped what the others had added. The browser fires `storage` in every *other* tab
 * when a key changes; we reload that store from storage, so all tabs show, and then write, the same.
 * Re-saving the same value fires no event, so tabs don't ping-pong.
 *
 * And a failed save is no longer silent: when the browser refuses a write (storage full, or
 * blocked), a sticky toast says so until a later save of that store gets through. Each save
 * writes the whole store, so the next one that succeeds also carries everything that failed.
 */

type Rehydratable = { getState: () => unknown; persist: { rehydrate: () => Promise<void> | void } };
const stores = new Map<string, Rehydratable>();

const failing = new Set<string>();
let failToast: string | null = null;

const guarded: StateStorage = {
  getItem: (name) => localStorage.getItem(name),
  removeItem: (name) => localStorage.removeItem(name),
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch (err) {
      console.error(`Khrion: no se pudo guardar ${name}`, err);
      failing.add(name);
      if (failToast) return;
      const full = err instanceof DOMException && err.name === 'QuotaExceededError';
      failToast = toast(
        full
          ? 'No se pudo guardar: el navegador se quedó sin espacio. Tus últimos cambios se perderán si cierras Khrion.'
          : 'No se pudo guardar: el navegador bloqueó el guardado. Tus últimos cambios se perderán si cierras Khrion.',
        {
          sticky: true,
          onClose: () => (failToast = null),
          actions: [
            {
              label: 'Ir a Ajustes',
              // through the registry: appStore itself is built with this persist
              onClick: () => (stores.get('khrion:app.v2')?.getState() as { go?: (v: string) => void } | undefined)?.go?.('settings'),
            },
          ],
        },
      );
      return;
    }
    if (failing.delete(name) && !failing.size && failToast) toastManager.close(failToast);
  },
};


export const persist = ((config: Parameters<typeof zustandPersist>[0], options: Parameters<typeof zustandPersist>[1]) =>
  (set: never, get: never, api: Rehydratable) => {
    const opts = { ...options, storage: options.storage ?? createJSONStorage(() => guarded) };
    const state = (zustandPersist(config, opts) as unknown as (s: never, g: never, a: Rehydratable) => unknown)(set, get, api);
    stores.set(options.name, api);
    return state;
  }) as unknown as typeof zustandPersist;

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== localStorage) return;
    // cleared, or a Khrion key removed (Borrar todo, a restore): start over from what's stored now
    if (e.key === null || (e.key.startsWith('khrion:') && e.newValue === null)) {
      location.reload();
      return;
    }
    void stores.get(e.key)?.persist.rehydrate();
  });
}
