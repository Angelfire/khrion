import { useEffect, useState } from 'react';
import { storageKind, usage } from './db';

/**
 * Everything Khrion keeps lives in this browser, so how safe that storage is matters:
 * - persistent storage: the browser won't evict it to free space;
 * - installed (home screen): Safari doesn't apply its 7-day cap on script storage,
 *   and Chrome grants persistence to installed apps.
 */

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // offer it from "Tus datos" instead of the browser's banner
    installEvent = e as InstallPrompt;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    void protectStorage();
  });
}

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** iPhone/iPad Safari can only install from the share sheet; there's no prompt to trigger. */
export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Ask once the person has started using Khrion; Chrome and Safari decide silently, Firefox asks. */
export async function protectStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    const granted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    notify();
    return granted;
  } catch {
    return false;
  }
}

export async function promptInstall() {
  if (!installEvent) return;
  const e = installEvent;
  installEvent = null;
  await e.prompt();
  await e.userChoice;
  notify();
}

export type StorageSafety = 'installed' | 'persistent' | 'at-risk' | 'unknown';

/** Live view of how protected the data is, plus whether an install prompt is available. */
export function useStorageSafety() {
  const [safety, setSafety] = useState<StorageSafety>('unknown');
  const [canInstall, setCanInstall] = useState(Boolean(installEvent));

  useEffect(() => {
    let alive = true;
    const check = async () => {
      setCanInstall(Boolean(installEvent));
      const persisted = (await navigator.storage?.persisted?.().catch(() => false)) ?? false;
      if (alive) setSafety(isInstalled() ? 'installed' : persisted ? 'persistent' : 'at-risk');
    };
    void check();
    listeners.add(check);
    return () => {
      alive = false;
      listeners.delete(check);
    };
  }, []);

  return { safety, canInstall };
}

/** localStorage's cap is per site, about 5 million characters in Chrome, Firefox and Safari. */
const LOCAL_LIMIT = 5_000_000;

/** How much room Khrion's data takes, and how much the browser gives it: IndexedDB's share comes
 *  from `navigator.storage.estimate()` (the whole site, caches included), localStorage's is fixed. */
export function useStorageUse() {
  const [use, setUse] = useState<{ used: number; limit: number } | null>(null);
  useEffect(() => {
    let alive = true;
    const used = usage();
    if (storageKind() === 'localstorage') setUse({ used, limit: LOCAL_LIMIT });
    else
      void navigator.storage
        ?.estimate?.()
        .then(({ quota }) => alive && quota && setUse({ used, limit: quota }))
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return use;
}

/** Only in builds: a dev server under a service worker would serve stale modules. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
