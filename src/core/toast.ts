import { Toast } from '@base-ui/react/toast';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastData {
  actions?: ToastAction[];
}

/** Global Base UI toast manager, so toasts can be raised outside React. */
export const toastManager = Toast.createToastManager<ToastData>();

/** Toasts raised before the toaster mounts (e.g. by a store while it loads, before React renders).
 *  Base UI's manager drops events nobody listens to yet, so they wait here. */
let mounted = false;
const early = new Map<string, Parameters<typeof toastManager.add>[0]>();

/** Called by the toaster once it listens: shows what was raised before. */
export const toasterMounted = () => {
  mounted = true;
  early.forEach((t) => toastManager.add(t));
  early.clear();
};

/** Close a toast, including one still waiting for the toaster. */
export const closeToast = (id: string) => {
  if (!early.delete(id)) toastManager.close(id);
};

/** Sticky toasts (reminders, doses) wait for an answer and are announced assertively. */
export const toast = (
  text: string,
  opts?: { actions?: ToastAction[]; sticky?: boolean; timeout?: number; onClose?: () => void },
) => {
  const t = {
    id: crypto.randomUUID(),
    title: text,
    timeout: opts?.sticky ? 0 : (opts?.timeout ?? 4000),
    priority: opts?.sticky ? ('high' as const) : ('low' as const),
    data: { actions: opts?.actions },
    onClose: opts?.onClose,
  };
  if (!mounted) {
    early.set(t.id, t);
    return t.id;
  }
  return toastManager.add(t);
};

type WithId = { id: string };

/** Delete an item right away and offer "Deshacer" for a few seconds.
 *  Undo puts the same item back where it was (other edits made meanwhile survive). */
export function removeWithUndo<S, K extends keyof S>(
  store: { getState(): S; setState(partial: Partial<S>): void },
  key: K,
  id: string,
  title: string,
) {
  const read = () => store.getState()[key] as unknown as WithId[];
  const write = (list: WithId[]) => store.setState({ [key]: list } as unknown as Partial<S>);
  const list = read();
  const index = list.findIndex((x) => x.id === id);
  if (index < 0) return;
  const item = list[index];
  write(list.filter((x) => x.id !== id));
  const name = title.length > 40 ? `${title.slice(0, 39)}…` : title;
  toast(name ? `Borraste «${name}»` : 'Borrado', {
    timeout: 6000,
    actions: [
      {
        label: 'Deshacer',
        onClick: () => {
          const current = read();
          if (current.some((x) => x.id === id)) return;
          const next = [...current];
          next.splice(Math.min(index, next.length), 0, item);
          write(next);
        },
      },
    ],
  });
}

/** Delete several items at once (e.g. "Limpiar completadas") with one "Deshacer".
 *  Undo puts each back at its old position; items edited or re-added meanwhile are kept. */
export function removeManyWithUndo<S, K extends keyof S>(
  store: { getState(): S; setState(partial: Partial<S>): void },
  key: K,
  ids: string[],
  what: (n: number) => string,
) {
  const read = () => store.getState()[key] as unknown as WithId[];
  const write = (list: WithId[]) => store.setState({ [key]: list } as unknown as Partial<S>);
  const drop = new Set(ids);
  const list = read();
  const removed = list.map((item, index) => ({ item, index })).filter(({ item }) => drop.has(item.id));
  if (!removed.length) return;
  write(list.filter((x) => !drop.has(x.id)));
  toast(`Borraste ${what(removed.length)}`, {
    timeout: 8000,
    actions: [
      {
        label: 'Deshacer',
        onClick: () => {
          const next = [...read()];
          // ascending order, so earlier reinserts don't shift the later positions
          for (const { item, index } of removed) if (!next.some((x) => x.id === item.id)) next.splice(Math.min(index, next.length), 0, item);
          write(next);
        },
      },
    ],
  });
}

/** Best-effort system notification (only if permission was granted). Goes through the
 *  service worker when there is one: Android only shows notifications that way. */
export const notify = (title: string, body?: string) => {
  if ('Notification' in window && Notification.permission === 'granted') {
    const direct = () => {
      try {
        new Notification(title, { body });
      } catch {
        /* no way to show it here; the in-app toast still does */
      }
    };
    if (!('serviceWorker' in navigator)) direct();
    else
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => (reg ? reg.showNotification(title, { body, icon: '/icon-192.png', tag: title }) : direct()))
        .catch(direct);
  }
  navigator.vibrate?.(200);
};

const CHEERS = ['¡Bien hecho! 🎉', '¡Una menos! ✨', '¡Eso es! 💪', 'Pequeños pasos 🌱', '¡Lo lograste! 🌟'];
export const cheer = () => toast(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
