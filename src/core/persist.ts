import { createJSONStorage, persist as zustandPersist, type StateStorage } from 'zustand/middleware';
import { closeToast, toast } from './toast';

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
 *
 * And versions can't wipe data. zustand alone, on a stored version it has no `migrate` for (or one
 * newer than this build, e.g. a backup made by a later Khrion), logs an error, starts empty and the
 * next save overwrites what was on disk. Here: older data with no `migrate` loads as it is; newer
 * data, or a `migrate` that throws, leaves that store untouched on disk (never written again in this
 * session) and a sticky toast says so.
 */

type Rehydratable = { getState: () => unknown; persist: { rehydrate: () => Promise<void> | void } };
const stores = new Map<string, Rehydratable>();

const failing = new Set<string>();
let failToast: string | null = null;

/** Stores whose saved data this build can't read safely: left on disk as they are. */
const blocked = new Set<string>();
const versions = new Map<string, number>();
/** The schema version this build saves `name` with (0 when the store never set one). */
export const storeVersion = (name: string) => versions.get(name);

let blockToast: string | null = null;
const block = (name: string, why: 'newer' | 'broken', err?: unknown) => {
  console.error(`Khrion: ${name} no se pudo abrir (${why}); no se sobrescribe`, err ?? '');
  blocked.add(name);
  if (blockToast) return;
  blockToast = toast(
    why === 'newer'
      ? 'Parte de tus datos se guardó con una versión más nueva de Khrion. No se ha tocado: recarga para actualizar la app.'
      : 'No se pudo abrir parte de tus datos. Siguen guardados tal cual; descarga una copia en Ajustes antes de seguir.',
    { sticky: true, onClose: () => (blockToast = null), actions: [{ label: 'Recargar', onClick: () => location.reload() }] },
  );
};

type Migrate = (state: unknown, from: number) => unknown;
const safeMigrate = (name: string, version: number, migrate?: Migrate) => (state: unknown, from: number) => {
  if (from > version) return block(name, 'newer'); // undefined: the store keeps its defaults
  if (!migrate) return state; // older and nothing to change: keep it rather than start empty
  try {
    return migrate(state, from);
  } catch (err) {
    return block(name, 'broken', err);
  }
};

const guarded: StateStorage = {
  getItem: (name) => localStorage.getItem(name),
  removeItem: (name) => localStorage.removeItem(name),
  setItem: (name, value) => {
    if (blocked.has(name)) return;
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
    if (failing.delete(name) && !failing.size && failToast) closeToast(failToast);
  },
};


export const persist = ((config: Parameters<typeof zustandPersist>[0], options: Parameters<typeof zustandPersist>[1]) =>
  (set: never, get: never, api: Rehydratable) => {
    const version = options.version ?? 0;
    versions.set(options.name, version);
    const opts = {
      ...options,
      version,
      storage: options.storage ?? createJSONStorage(() => guarded),
      migrate: safeMigrate(options.name, version, options.migrate as Migrate | undefined),
    } as typeof options;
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
