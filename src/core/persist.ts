import { persist as zustandPersist } from 'zustand/middleware';

/**
 * zustand's `persist`, plus one thing it doesn't do: keep every open Khrion in step.
 *
 * Each tab (and, on desktop, the installed app next to a browser tab: same origin, same storage)
 * holds its own copy in memory and writes a whole store at a time, so without this the last tab to
 * save silently wiped what the others had added. The browser fires `storage` in every *other* tab
 * when a key changes; we reload that store from storage, so all tabs show, and then write, the same.
 * Re-saving the same value fires no event, so tabs don't ping-pong.
 */

type Rehydratable = { persist: { rehydrate: () => Promise<void> | void } };
const stores = new Map<string, Rehydratable>();

export const persist = ((config: Parameters<typeof zustandPersist>[0], options: Parameters<typeof zustandPersist>[1]) =>
  (set: never, get: never, api: Rehydratable) => {
    const state = (zustandPersist(config, options) as unknown as (s: never, g: never, a: Rehydratable) => unknown)(set, get, api);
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
