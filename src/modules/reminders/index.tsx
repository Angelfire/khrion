import { useEffect, useState } from 'react';
import { Bell, Trash } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AgendaItem, ModuleDefinition } from '../../core/types';
import { fmtTime, fmtWhen, toISODate, toLocalInput, toMs, uid } from '../../core/date';
import { navigate } from '../../core/appStore';
import { notify, removeWithUndo, toast } from '../../core/toast';
import { CheckCircle, ChoiceGroup, ChoiceItem, Empty, TopBar } from '../../core/ui';
import { KIND_META } from '../../core/kinds';

type Repeat = 'none' | 'daily' | 'weekly';

interface Reminder {
  id: string;
  title: string;
  at: number;
  repeat: Repeat;
  done: boolean;
  fired: boolean;
}

interface RemindersState {
  reminders: Reminder[];
  add: (r: Pick<Reminder, 'title' | 'at' | 'repeat'>) => void;
  complete: (id: string) => void;
  snooze: (id: string, minutes: number) => void;
  markFired: (id: string) => void;
  remove: (id: string) => void;
}

const STEP: Record<Repeat, number> = { none: 0, daily: 86_400_000, weekly: 7 * 86_400_000 };
const COLOR = KIND_META.reminder.color;

const useReminders = create<RemindersState>()(
  persist(
    (set) => ({
      reminders: [],
      add: (r) => set((s) => ({ reminders: [...s.reminders, { ...r, id: uid(), done: false, fired: false }] })),
      complete: (id) =>
        set((s) => ({
          reminders: s.reminders.map((r) => {
            if (r.id !== id) return r;
            if (r.repeat === 'none') return { ...r, done: true };
            let next = r.at;
            while (next <= Date.now()) next += STEP[r.repeat];
            return { ...r, at: next, fired: false };
          }),
        })),
      snooze: (id, minutes) =>
        set((s) => ({
          reminders: s.reminders.map((r) => (r.id === id ? { ...r, at: Date.now() + minutes * 60_000, fired: false } : r)),
        })),
      markFired: (id) => set((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, fired: true } : r)) })),
      remove: (id) => set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) })),
    }),
    { name: 'khrion:reminders' },
  ),
);

function ReminderScheduler() {
  useEffect(() => {
    const check = () => {
      const { reminders, markFired, complete, snooze } = useReminders.getState();
      for (const r of reminders) {
        if (r.done || r.fired || r.at > Date.now()) continue;
        markFired(r.id);
        notify(`⏰ ${r.title}`, 'Recordatorio de Khrion');
        toast(`⏰ ${r.title}`, {
          sticky: true,
          actions: [
            { label: 'Hecho', onClick: () => complete(r.id) },
            { label: '+10 min', onClick: () => snooze(r.id, 10) },
          ],
        });
      }
    };
    check();
    const i = setInterval(check, 10_000);
    return () => clearInterval(i);
  }, []);
  return null;
}

const at = (h: number, plusDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + plusDays);
  d.setHours(h, 0, 0, 0);
  return d.getTime();
};
const lateDay = () => new Date().getHours() >= 18;

const PRESETS: { label: () => string; get: () => number }[] = [
  { label: () => '10 min', get: () => Date.now() + 10 * 60_000 },
  { label: () => '1 hora', get: () => Date.now() + 60 * 60_000 },
  { label: () => (lateDay() ? 'Mañana 18:00' : 'Esta tarde'), get: () => at(18, lateDay() ? 1 : 0) },
  { label: () => 'Mañana 9:00', get: () => at(9, 1) },
];

/** When a captured reminder fires. Without a time it means "that day": 9:00,
 *  or the next round hour when 9:00 has already passed, so it is never born overdue. */
const captureAt = (date?: string, time?: string) => {
  if (!date) return Date.now() + 3_600_000;
  if (time) return toMs(date, time);
  const nine = toMs(date, '09:00');
  if (nine > Date.now()) return nine;
  const next = new Date();
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next.getTime();
};

function ReminderRow({ r }: { r: Reminder }) {
  const { complete, snooze } = useReminders();
  const overdue = !r.done && r.at <= Date.now();
  return (
    <div className={`agenda-row ${r.done ? 'done' : ''}`}>
      <CheckCircle done={r.done} color={COLOR} label={r.title} onClick={() => !r.done && complete(r.id)} />
      <span className="agenda-main">
        <span className="agenda-title">{r.title}</span>
        <span className={`agenda-sub ${overdue ? 'danger' : ''}`}>
          {fmtWhen(r.at)}
          {r.repeat === 'daily' && ' · cada día'}
          {r.repeat === 'weekly' && ' · cada semana'}
        </span>
      </span>
      {overdue && (
        <button className="btn small" onClick={() => snooze(r.id, 10)}>
          +10 min
        </button>
      )}
      <button className="icon-btn" onClick={() => removeWithUndo(useReminders, 'reminders', r.id, r.title)} aria-label={`Borrar ${r.title}`}>
        <Trash size={18} />
      </button>
    </div>
  );
}

function NotificationBanner() {
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'denied'));
  if (perm !== 'default') return null;
  return (
    <div className="banner">
      <Bell size={18} /> Activa las notificaciones para avisarte aunque estés en otra pestaña.
      <button className="btn small primary" onClick={() => Notification.requestPermission().then(setPerm)}>
        Activar
      </button>
    </div>
  );
}

function RemindersPage() {
  const { reminders, add } = useReminders();
  const [title, setTitle] = useState('');
  const [preset, setPreset] = useState<number | 'custom'>(1);
  const [custom, setCustom] = useState(() => Date.now() + 3_600_000);
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [, setTick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(i);
  }, []);

  const when = preset === 'custom' ? custom : PRESETS[preset].get();
  const now = Date.now();
  const active = reminders.filter((r) => !r.done).sort((a, b) => a.at - b.at);
  const overdue = active.filter((r) => r.at <= now);
  const upcoming = active.filter((r) => r.at > now);

  return (
    <div className="page">
      <TopBar title="Recordatorios" />
      <NotificationBanner />
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          add({ title: title.trim(), at: when, repeat });
          toast(`Te aviso ${fmtWhen(when)} 👍`);
          setTitle('');
        }}
      >
        <input className="input-lg" placeholder="Recuérdame…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <ChoiceGroup value={preset} onChange={setPreset} label="Cuándo">
          {PRESETS.map((p, i) => (
            <ChoiceItem key={i} value={i} className={`chip ${preset === i ? 'active' : ''}`}>
              {p.label()}
            </ChoiceItem>
          ))}
          <ChoiceItem value="custom" className={`chip ${preset === 'custom' ? 'active' : ''}`}>
            Otro…
          </ChoiceItem>
        </ChoiceGroup>
        {preset === 'custom' && (
          <input
            type="datetime-local"
            value={toLocalInput(custom)}
            onChange={(e) => e.target.value && setCustom(new Date(e.target.value).getTime())}
          />
        )}
        <div className="row between wrap">
          <select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
            <option value="none">Una vez</option>
            <option value="daily">Cada día</option>
            <option value="weekly">Cada semana</option>
          </select>
          <span className="muted small">→ {fmtWhen(when)}</span>
          <button className="btn primary" disabled={!title.trim()}>
            Recordar
          </button>
        </div>
      </form>

      {overdue.length > 0 && (
        <>
          <h2 className="section-title">Pendientes</h2>
          <div className="list">
            {overdue.map((r) => (
              <ReminderRow key={r.id} r={r} />
            ))}
          </div>
        </>
      )}
      <h2 className="section-title">Próximos</h2>
      {upcoming.length ? (
        <div className="list">
          {upcoming.map((r) => (
            <ReminderRow key={r.id} r={r} />
          ))}
        </div>
      ) : (
        <Empty>Nada pendiente 🌿</Empty>
      )}
    </div>
  );
}

export const remindersModule: ModuleDefinition = {
  id: 'reminders',
  name: 'Recordatorios',
  icon: Bell,
  color: COLOR,
  description: 'Avisos con atajos ("en 1 hora", "mañana 9:00"), repetición y posponer.',
  Page: RemindersPage,
  Background: ReminderScheduler,
  agenda: {
    subscribe: (l) => useReminders.subscribe(l),
    getItems: (date) => {
      const { reminders, complete } = useReminders.getState();
      return reminders
        .filter((r) => !r.done && toISODate(new Date(r.at)) === date)
        .map<AgendaItem>((r) => ({
          id: r.id,
          moduleId: 'reminders',
          kind: 'reminder',
          date,
          time: fmtTime(r.at),
          title: r.title,
          subtitle: r.repeat !== 'none' ? (r.repeat === 'daily' ? 'Cada día' : 'Cada semana') : undefined,
          toggle: () => complete(r.id),
          open: () => navigate('reminders'),
        }));
    },
  },
  capture: {
    kinds: ['reminder'],
    create: (d) =>
      useReminders.getState().add({
        title: d.title,
        at: captureAt(d.date, d.time),
        repeat: 'none',
      }),
  },
};
