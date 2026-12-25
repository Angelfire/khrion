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

/** Sticky toasts (reminders, doses) wait for an answer and are announced assertively. */
export const toast = (text: string, opts?: { actions?: ToastAction[]; sticky?: boolean }) =>
  toastManager.add({
    title: text,
    timeout: opts?.sticky ? 0 : 4000,
    priority: opts?.sticky ? 'high' : 'low',
    data: { actions: opts?.actions },
  });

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
