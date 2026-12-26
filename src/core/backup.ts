import { fmtMedDate, toISODate, todayISO } from './date';
import { storeVersion } from './persist';
import { toast } from './toast';

/** Everything Khrion stores lives under this prefix (zustand persist, one key per store). */
const PREFIX = 'khrion:';
/** Bookkeeping about this browser; outside the prefix so backups never carry it. */
const LAST_EXPORT = 'khrion-last-export';
const BEFORE_RESTORE = 'khrion-before-restore';
/** Per tab (sessionStorage): the other open tabs reload too, and only this one should announce it. */
const RESTORED = 'khrion-restored';
const UNDONE = 'khrion-restore-undone';

type Entries = [string, unknown][];

const ownKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
const snapshot = (): Entries => ownKeys().map((k) => [k, JSON.parse(localStorage.getItem(k)!)]);
/** Replace (not merge): data the backup doesn't have must not linger. */
const replaceAll = (entries: Entries) => {
  ownKeys().forEach((k) => localStorage.removeItem(k));
  entries.forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
};

export const lastExport = () => Number(localStorage.getItem(LAST_EXPORT)) || null;

export const exportData = () => {
  const data = Object.fromEntries(snapshot());
  const name = `khrion-backup-${todayISO()}.json`;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
  localStorage.setItem(LAST_EXPORT, String(Date.now()));
  toast(`Copia descargada: ${name}`);
};

export interface Backup {
  entries: Entries;
  date: string;
}

/** Read a backup file; null when it can't be read or isn't a Khrion export, 'newer' when a later
 *  Khrion made it (this build can't migrate it down, so restoring would only hide that data). */
export const readBackup = async (file: File): Promise<Backup | 'newer' | null> => {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const entries = Object.entries(data).filter(([k]) => k.startsWith(PREFIX));
  // every store is saved by zustand persist as { state, version }
  const valid = entries.length > 0 && entries.every(([, v]) => !!v && typeof v === 'object' && 'state' in v);
  if (!valid) return null;
  const newer = entries.some(([k, v]) => {
    const own = storeVersion(k);
    const saved = (v as { version?: unknown }).version;
    return own !== undefined && typeof saved === 'number' && saved > own;
  });
  if (newer) return 'newer';
  const named = file.name.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  return { entries, date: named ?? toISODate(new Date(file.lastModified)) };
};

/** Keep a safety copy of the current data so the restore can be undone after the reload. */
export const restoreBackup = ({ entries, date }: Backup) => {
  try {
    localStorage.setItem(BEFORE_RESTORE, JSON.stringify(snapshot()));
  } catch {
    localStorage.removeItem(BEFORE_RESTORE); // no room for it: restore anyway, without undo
  }
  sessionStorage.setItem(RESTORED, date);
  replaceAll(entries);
  location.reload();
};

/** On boot: confirm a restore that just happened and offer to go back. */
export const announceRestore = () => {
  if (sessionStorage.getItem(UNDONE)) {
    sessionStorage.removeItem(UNDONE);
    toast('Volviste a tus datos de antes de restaurar.');
    return;
  }
  const date = sessionStorage.getItem(RESTORED);
  if (!date) return;
  sessionStorage.removeItem(RESTORED);
  const saved = localStorage.getItem(BEFORE_RESTORE);
  toast(`Restauraste la copia del ${fmtMedDate(date)}.`, {
    timeout: 12000,
    onClose: () => localStorage.removeItem(BEFORE_RESTORE),
    actions: saved
      ? [
          {
            label: 'Deshacer',
            onClick: () => {
              replaceAll(JSON.parse(saved) as Entries);
              sessionStorage.setItem(UNDONE, '1');
              location.reload();
            },
          },
        ]
      : undefined,
  });
};
