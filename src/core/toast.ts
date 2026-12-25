import { create } from 'zustand';
import { uid } from './date';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  text: string;
  actions?: ToastAction[];
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id'>, opts?: { sticky?: boolean }) => void;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (t, opts) => {
    const id = uid();
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    if (!opts?.sticky) setTimeout(() => get().dismiss(id), 4000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (text: string, opts?: { actions?: ToastAction[]; sticky?: boolean }) =>
  useToasts.getState().push({ text, actions: opts?.actions }, { sticky: opts?.sticky });

/** Best-effort system notification (only if permission was granted). */
export const notify = (title: string, body?: string) => {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      /* some browsers need a service worker; the in-app toast still shows */
    }
  }
  navigator.vibrate?.(200);
};

const CHEERS = ['¡Bien hecho! 🎉', '¡Una menos! ✨', '¡Eso es! 💪', 'Pequeños pasos 🌱', '¡Lo lograste! 🌟'];
export const cheer = () => toast(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
