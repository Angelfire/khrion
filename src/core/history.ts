/**
 * Ties the in-app back stack (views, sheets, confirmations) to the browser history, so the
 * system back button/gesture closes the top layer or returns to the previous screen instead
 * of leaving Khrion.
 *
 * - `entries` mirrors the history entries we pushed above the page's own entry; each carries
 *   its layer id in `history.state`, so a back press is resolved by id, not by counting.
 * - Our own history moves are serialized: `history.back()`/`go()` are async, so a push that
 *   happens meanwhile (a sheet closing as another opens) waits until the move has landed.
 * - A layer closed from the middle of the stack can't be removed from history: it's marked
 *   dead and skipped when back lands on it, so no back press is ever "wasted".
 */
type Entry = { id: number; close: () => void; dead: boolean };

const entries: Entry[] = [];
let nextId = 1;
/** Entries left in history by an earlier page load carry another boot id: they're "below" us. */
const BOOT = Math.random().toString(36).slice(2);
type State = { khrion?: number; boot?: string } | null;

/** What the popstate we're waiting for means: our own rewind, or a back press to resolve. */
let awaiting: 'rewind' | 'back' | null = null;
const queue: (() => void)[] = [];

let stuck: ReturnType<typeof setTimeout> | undefined;
/** Start one of our async history moves; if its popstate never arrives, don't block forever. */
const expect = (kind: 'rewind' | 'back') => {
  awaiting = kind;
  clearTimeout(stuck);
  stuck = setTimeout(() => {
    awaiting = null;
    drain();
  }, 600);
};

const drain = () => {
  while (!awaiting && queue.length) queue.shift()!();
};
const enqueue = (op: () => void) => {
  queue.push(op);
  drain();
};

/** Rewind `n` entries that are already off our stack (no layer to close). */
const rewind = (n: number) =>
  enqueue(() => {
    expect('rewind');
    history.go(-n);
  });

const rewindForward = () =>
  enqueue(() => {
    expect('rewind');
    history.back();
  });

/** Drop dead entries sitting on top of the stack, rewinding history past them. */
const dropDeadTop = () => {
  let n = 0;
  while (entries.length && entries[entries.length - 1].dead) {
    entries.pop();
    n++;
  }
  if (n) rewind(n);
};

/** A history move landed on `state`: close every layer above that entry. */
const resolveBack = (state: State) => {
  const ours = state?.boot === BOOT;
  const at = ours ? entries.findIndex((e) => e.id === state.khrion) : -1;
  // only a forward press can land on one of our entries that's no longer on the stack
  if (ours && at < 0) return rewindForward();
  const keep = at + 1;
  // close from the top down; their own release() calls become no-ops
  for (const e of entries.splice(keep).reverse()) if (!e.dead) e.close();
  dropDeadTop();
};

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    const kind = awaiting;
    awaiting = null;
    clearTimeout(stuck);
    if (kind !== 'rewind') resolveBack(e.state as State);
    drain();
  });
}

/** Push a history entry for a layer; returns `release`, to call when the UI closed it itself. */
export function pushLayer(close: () => void): () => void {
  const entry: Entry = { id: nextId++, close, dead: false };
  entries.push(entry);
  enqueue(() => history.pushState({ khrion: entry.id, boot: BOOT }, ''));
  return () => {
    if (!entries.includes(entry) || entry.dead) return; // already closed by a back press
    entry.dead = true;
    dropDeadTop();
  };
}

/** Back press from inside the app (the "Atrás" button): same path as the system back. */
export function goBack(fallback: () => void) {
  if (!entries.some((e) => !e.dead)) return fallback();
  enqueue(() => {
    expect('back');
    history.back();
  });
}

/** Drop every layer at once (bottom-bar navigation resets the stack). */
export function resetLayers() {
  const n = entries.length;
  if (!n) return;
  entries.length = 0;
  rewind(n);
}
