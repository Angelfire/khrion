/**
 * Where Khrion's data lives: IndexedDB, with localStorage as the fallback when IndexedDB can't open
 * (some private modes). IndexedDB holds far more than localStorage's ~5 MB, writes off the main
 * thread and is what the browser evicts last.
 *
 * Everything is read into memory once, before the app renders (`openStorage`), so stores keep
 * loading synchronously: no flash of empty screens, and nothing can save defaults over real data
 * while it loads. Writes land in memory at once and reach disk shortly after, several changes in one
 * transaction (typing in a note no longer rewrites the store on every key). Leaving the page can
 * abort an IndexedDB write mid-way, so what's still pending then is also put in localStorage, which
 * writes synchronously, and applied on the next start.
 *
 * Values are stored as the same JSON strings localStorage held, so backups and the move between
 * the two are a plain copy.
 */

const PREFIX = 'khrion:';
/** The localStorage data as it was when it moved to IndexedDB, kept once just in case. */
const LEGACY = 'khrion-legacy-localstorage';
/** Writes not yet confirmed when the page went away; applied on the next start. */
const PENDING = 'khrion-pending';
const DELAY = 200;

type Puts = [string, string][];

interface Backend {
  kind: 'indexeddb' | 'localstorage';
  load(): Promise<Puts>;
  get(key: string): Promise<string | undefined>;
  /** One transaction: everything is written, or nothing. */
  write(puts: Puts, dels: string[], clear?: boolean): Promise<void>;
}

/* ---------- backends ---------- */

const done = (req: IDBRequest | IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    if ('oncomplete' in req) {
      req.oncomplete = () => resolve();
      req.onabort = req.onerror = () => reject(req.error ?? new DOMException('IndexedDB transaction failed', 'AbortError'));
    } else {
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    }
  });

async function openIDB(): Promise<Backend> {
  const open = indexedDB.open('khrion', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('kv');
  await done(open);
  const db = open.result;
  // another tab upgrading the schema later: step aside instead of blocking it
  db.onversionchange = () => db.close();
  const kv = (mode: IDBTransactionMode) => db.transaction('kv', mode).objectStore('kv');
  return {
    kind: 'indexeddb',
    async load() {
      const store = kv('readonly');
      const keys = store.getAllKeys();
      const values = store.getAll();
      await done(store.transaction);
      return (keys.result as string[]).map((k, i) => [k, values.result[i] as string]);
    },
    async get(key) {
      const req = kv('readonly').get(key);
      await done(req);
      return req.result as string | undefined;
    },
    async write(puts, dels, clear) {
      const store = kv('readwrite');
      if (clear) store.clear();
      dels.forEach((k) => store.delete(k));
      puts.forEach(([k, v]) => store.put(v, k));
      await done(store.transaction);
    },
  };
}

const ownLocalKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

const localBackend: Backend = {
  kind: 'localstorage',
  load: async () => ownLocalKeys().map((k) => [k, localStorage.getItem(k)!]),
  get: async (key) => localStorage.getItem(key) ?? undefined,
  async write(puts, dels, clear) {
    if (clear) ownLocalKeys().forEach((k) => localStorage.removeItem(k));
    dels.forEach((k) => localStorage.removeItem(k));
    puts.forEach(([k, v]) => localStorage.setItem(k, v));
  },
};

/* ---------- memory, and the way to disk ---------- */

let backend: Backend = localBackend;
let opened = false;
/** Parsed values, what stores read. */
const cache = new Map<string, unknown>();
/** What disk holds, as written: unchanged values aren't written (or announced) again. */
const disk = new Map<string, string>();
/** Changed in memory, not on disk yet: the value, or null to delete. */
const dirty = new Map<string, unknown>();
/** Sent to disk, not confirmed yet. */
const inflight = new Map<string, unknown>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Set once everything was replaced and a reload is coming: nothing old may be written after. */
let frozen = false;

export interface WriteListener {
  saved(keys: string[]): void;
  failed(keys: string[], err: unknown): void;
}
let listener: WriteListener | undefined;
export const onWrite = (l: WriteListener) => (listener = l);

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('khrion-data') : null;
type Message = { keys: string[] } | { reset: true };
const tell = (m: Message) => channel?.postMessage(m);

function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (frozen || !dirty.size) return;
  const batch = [...dirty];
  dirty.clear();
  const puts: Puts = [];
  const dels: string[] = [];
  for (const [k, v] of batch) {
    if (v === null) {
      if (disk.has(k)) dels.push(k);
      continue;
    }
    const json = JSON.stringify(v);
    if (disk.get(k) !== json) puts.push([k, json]);
  }
  const keys = [...puts.map(([k]) => k), ...dels];
  if (!keys.length) return listener?.saved(batch.map(([k]) => k));
  for (const [k, v] of batch) inflight.set(k, v);
  const settle = () => {
    for (const [k, v] of batch) if (inflight.get(k) === v) inflight.delete(k);
    if (!inflight.size && !dirty.size) localStorage.removeItem(PENDING);
  };
  backend.write(puts, dels).then(
    () => {
      settle();
      puts.forEach(([k, v]) => disk.set(k, v));
      dels.forEach((k) => disk.delete(k));
      listener?.saved(batch.map(([k]) => k));
      tell({ keys });
    },
    (err) => {
      settle();
      // keep them for the next try, unless something newer took their place meanwhile
      for (const [k, v] of batch) if (!dirty.has(k)) dirty.set(k, v);
      listener?.failed(keys, err);
    },
  );
}

const schedule = () => {
  if (!timer) timer = setTimeout(flush, DELAY);
};

/** Leaving or hiding the page: write now (a timer may never fire), and keep a synchronous copy of
 *  whatever isn't confirmed, since the browser may stop the write when the page goes away. */
function leaving() {
  flush();
  if (frozen || backend.kind !== 'indexeddb' || !inflight.size) return;
  try {
    localStorage.setItem(PENDING, JSON.stringify(Object.fromEntries(inflight)));
  } catch (err) {
    console.error('Khrion: no se pudo guardar la copia de lo pendiente', err);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', leaving);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && leaving());
}

/** Apply writes the last session didn't get to confirm (see `leaving`). */
async function applyPending(entries: Puts): Promise<Puts> {
  const raw = localStorage.getItem(PENDING);
  if (!raw) return entries;
  let pending: [string, unknown][];
  try {
    pending = Object.entries(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    localStorage.removeItem(PENDING);
    return entries;
  }
  const puts: Puts = [];
  const dels: string[] = [];
  for (const [k, v] of pending) v === null ? dels.push(k) : puts.push([k, JSON.stringify(v)]);
  await backend.write(puts, dels);
  localStorage.removeItem(PENDING);
  tell({ keys: [...puts.map(([k]) => k), ...dels] });
  const next = new Map(entries);
  dels.forEach((k) => next.delete(k));
  puts.forEach(([k, v]) => next.set(k, v));
  return [...next];
}

/* ---------- what the rest of Khrion uses ---------- */

/** Read everything into memory, moving localStorage data over the first time. Call before any store. */
export async function openStorage() {
  if (opened) return;
  try {
    backend = await openIDB();
  } catch (err) {
    console.error('Khrion: IndexedDB no está disponible; se sigue con localStorage', err);
    backend = localBackend;
  }
  let entries = await backend.load();
  if (backend.kind === 'indexeddb' && !entries.some(([k]) => k.startsWith(PREFIX))) {
    try {
      entries = await moveFromLocalStorage(entries);
    } catch (err) {
      console.error('Khrion: no se pudieron pasar los datos a IndexedDB; se sigue con localStorage', err);
      backend = localBackend;
      entries = await backend.load();
    }
  }
  if (backend.kind === 'indexeddb') entries = await applyPending(entries);
  for (const [k, v] of entries) {
    if (!k.startsWith(PREFIX)) continue;
    disk.set(k, v);
    try {
      cache.set(k, JSON.parse(v));
    } catch (err) {
      console.error(`Khrion: ${k} no se pudo leer`, err);
    }
  }
  opened = true;
}

/** First run on IndexedDB: copy, read it back, and only then let go of the localStorage copy. */
async function moveFromLocalStorage(current: Puts): Promise<Puts> {
  const old = await localBackend.load();
  if (!old.length) return current;
  await backend.write(old, []);
  const back = new Map(await backend.load());
  if (old.some(([k, v]) => back.get(k) !== v)) throw new Error('Khrion: la copia a IndexedDB no coincide; no se toca localStorage');
  try {
    localStorage.setItem(LEGACY, JSON.stringify(Object.fromEntries(old)));
  } catch {
    /* no room for the extra copy: the data is safe in IndexedDB already */
  }
  await localBackend.write([], [], true);
  return [...back];
}

export const storageKind = () => backend.kind;

/** zustand `persist` storage over the memory copy. */
export const kv = {
  get: (key: string) => cache.get(key) ?? null,
  set(key: string, value: unknown) {
    if (!opened) console.error(`Khrion: ${key} se guardó antes de abrir el almacenamiento`);
    cache.set(key, value);
    dirty.set(key, value);
    schedule();
  },
  remove(key: string) {
    cache.delete(key);
    dirty.set(key, null);
    schedule();
  },
};

/** Every Khrion store as plain data (what a backup holds). */
export const entries = (): [string, unknown][] => [...cache].map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]);

/** Characters Khrion's data takes, as stored. */
export const usage = () => [...cache].reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);

/** Replace everything (restore, undo a restore, Borrar todo) in one transaction, then reload. */
export async function replaceAll(next: [string, unknown][]) {
  clearTimeout(timer);
  dirty.clear();
  frozen = true;
  await backend.write(
    next.map(([k, v]) => [k, JSON.stringify(v)]),
    [],
    true,
  );
  localStorage.removeItem(LEGACY); // "Borrar todo" means all of it
  localStorage.removeItem(PENDING);
  tell({ reset: true });
  location.reload();
}

/** Another tab saved: refresh those keys from disk and tell the stores (`onChange`). */
export function listen(onChange: (key: string) => void) {
  if (!channel) return;
  channel.onmessage = async ({ data }: MessageEvent<Message>) => {
    if ('reset' in data) return location.reload();
    for (const key of data.keys) {
      if (dirty.has(key)) continue; // ours is newer and about to be written: it wins, and tells them
      const raw = await backend.get(key);
      if (raw === undefined) return location.reload();
      disk.set(key, raw);
      cache.set(key, JSON.parse(raw));
      onChange(key);
    }
  };
}
