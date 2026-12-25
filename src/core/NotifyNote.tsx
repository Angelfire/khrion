import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { isInstalled, isIOS } from './storage';

type Perm = NotificationPermission | 'unsupported';

const readPerm = (): Perm => ('Notification' in window ? Notification.permission : 'unsupported');

/**
 * What Khrion can promise about alerts, said plainly. There's no push server (data never
 * leaves the device), so alerts only fire while Khrion is open; `whenClosed` says what
 * happens to the ones that come due while it isn't.
 */
export function NotifyNote({ whenClosed }: { whenClosed: string }) {
  const [perm, setPerm] = useState<Perm>(readPerm);

  // the person may change the permission in the browser's site settings meanwhile
  useEffect(() => {
    const sync = () => setPerm(readPerm());
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  const limit = <span className="muted small">Solo puedo avisarte con Khrion abierta. {whenClosed}</span>;

  if (perm === 'granted')
    return (
      <p className="note-line small">
        <Bell size={18} aria-hidden />
        <span>
          Te aviso con una notificación, también desde otra pestaña o app. Solo con Khrion abierta: {whenClosed.charAt(0).toLowerCase() + whenClosed.slice(1)}
        </span>
      </p>
    );

  const message =
    perm === 'default' ? (
      <>
        <strong>Activa las notificaciones</strong> para que te avise aunque estés en otra pestaña o app.
      </>
    ) : perm === 'denied' ? (
      <>
        <strong>Notificaciones bloqueadas:</strong> solo te aviso aquí dentro. Puedes permitirlas en los ajustes del sitio (el icono junto a la dirección).
      </>
    ) : isIOS() && !isInstalled() ? (
      <>
        <strong>En iPhone, instala Khrion para recibir notificaciones:</strong> en Safari, Compartir → «Añadir a pantalla de inicio».
      </>
    ) : (
      <>
        <strong>Este navegador no muestra notificaciones:</strong> solo te aviso aquí dentro.
      </>
    );

  return (
    <div className="banner subtle notify-note" role="note">
      {perm === 'default' ? <Bell size={18} aria-hidden /> : <BellOff size={18} aria-hidden />}
      <div className="stack tight grow">
        <span>{message}</span>
        {limit}
      </div>
      {perm === 'default' && (
        <button className="btn small primary" onClick={() => void Notification.requestPermission().then(setPerm)}>
          Activar
        </button>
      )}
    </div>
  );
}
