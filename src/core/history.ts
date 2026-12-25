/**
 * Ties the in-app back stack (views and open sheets) to the browser history, so the
 * system back button/gesture closes the top sheet or returns to the previous screen
 * instead of leaving Khrion.
 *
 * Every layer owns exactly one history entry we pushed. Entries are matched by count,
 * not by identity: closing a layer from the UI rewinds one entry and swallows the
 * resulting popstate; a real back press closes the top layer.
 */
type Layer = { close: () => void };

const layers: Layer[] = [];
let swallow = 0;

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (swallow > 0) {
      swallow--;
      return;
    }
    layers.pop()?.close();
  });
}

/** Push a history entry for a layer; returns `release`, to call when the UI closed it itself. */
export function pushLayer(close: () => void): () => void {
  const layer: Layer = { close };
  layers.push(layer);
  history.pushState({ khrion: layers.length }, '');
  return () => {
    const i = layers.indexOf(layer);
    if (i < 0) return; // already closed by a back press
    layers.splice(i, 1);
    swallow++;
    history.back();
  };
}

/** Back press from inside the app (the "Atrás" button): same path as the system back. */
export function goBack(fallback: () => void) {
  if (layers.length) history.back();
  else fallback();
}

/** Drop every layer at once (bottom-bar navigation resets the stack). */
export function resetLayers() {
  const n = layers.length;
  if (!n) return;
  layers.length = 0;
  swallow++;
  history.go(-n);
}
