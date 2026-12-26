import { useEffect, useState, type ReactNode } from 'react';
import { CirclePlus, Pause, Play, RotateCcw, Settings, Timer, X } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModuleDefinition } from '../../core/types';
import { fmtDuration, fmtMedDate } from '../../core/date';
import { useIsEnabled } from '../../core/modules';
import { cheer, notify, toast } from '../../core/toast';
import { CheckCircle, Empty, Field, PRIORITY_LABELS, RoundBtn, Segmented, Sheet, TopBar } from '../../core/ui';
import { useTasks } from '../tasks/store';
import { KIND_META } from '../../core/kinds';

type Mode = 'focus' | 'short' | 'long';
const LABEL: Record<Mode, string> = { focus: 'Enfoque', short: 'Pausa corta', long: 'Pausa larga' };
const COLOR = '#ee8a5b';

interface PomodoroState {
  durations: Record<Mode, number>;
  mode: Mode;
  endsAt: number | null;
  /** Seconds left while paused; null = full duration. */
  pausedLeft: number | null;
  sessions: number;
  taskIds: string[];
  setMode: (m: Mode) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  finish: () => void;
  setDuration: (m: Mode, minutes: number) => void;
  attach: (ids: string[]) => void;
  detach: (id: string) => void;
}

const usePomodoro = create<PomodoroState>()(
  persist(
    (set, get) => ({
      durations: { focus: 25, short: 5, long: 15 },
      mode: 'focus',
      endsAt: null,
      pausedLeft: null,
      sessions: 0,
      taskIds: [],
      setMode: (mode) => set({ mode, endsAt: null, pausedLeft: null }),
      start: () => {
        const { pausedLeft, durations, mode } = get();
        set({ endsAt: Date.now() + (pausedLeft ?? durations[mode] * 60) * 1000, pausedLeft: null });
      },
      pause: () => {
        const { endsAt } = get();
        if (endsAt) set({ endsAt: null, pausedLeft: Math.max(0, (endsAt - Date.now()) / 1000) });
      },
      reset: () => set({ endsAt: null, pausedLeft: null }),
      finish: () => {
        const { mode, sessions } = get();
        if (mode === 'focus') {
          const n = sessions + 1;
          set({ sessions: n, mode: n % 4 === 0 ? 'long' : 'short', endsAt: null, pausedLeft: null });
        } else set({ mode: 'focus', endsAt: null, pausedLeft: null });
      },
      setDuration: (m, minutes) => set((s) => ({ durations: { ...s.durations, [m]: Math.max(1, minutes) } })),
      attach: (ids) => set({ taskIds: ids }),
      detach: (id) => set((s) => ({ taskIds: s.taskIds.filter((x) => x !== id) })),
    }),
    { name: 'khrion:pomodoro' },
  ),
);

/** Keeps running while you navigate elsewhere in the app. */
function PomodoroTicker() {
  useEffect(() => {
    const i = setInterval(() => {
      const { endsAt, mode, finish } = usePomodoro.getState();
      if (endsAt && Date.now() >= endsAt) {
        finish();
        const msg = mode === 'focus' ? '¡Sesión terminada! Toma un respiro 🌿' : '¡Pausa terminada! De vuelta al enfoque 🎯';
        notify('⏱ Pomodoro', msg);
        toast(msg);
      }
    }, 500);
    return () => clearInterval(i);
  }, []);
  return null;
}

function useNow(active: boolean) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return;
    const i = setInterval(() => set((t) => t + 1), 250);
    return () => clearInterval(i);
  }, [active]);
}

function Ring({ progress, children }: { progress: number; children: ReactNode }) {
  const r = 140;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 320 320" className="ring-svg">
        <circle cx="160" cy="160" r={r} className="ring-track" />
        <circle
          cx="160"
          cy="160"
          r={r}
          className="ring-bar"
          strokeDasharray={c}
          strokeDashoffset={c * progress}
          transform="rotate(-90 160 160)"
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

function TaskPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tasks = useTasks((s) => s.tasks).filter((t) => !t.done);
  const { taskIds, attach } = usePomodoro();
  const [sel, setSel] = useState<string[]>(taskIds);
  useEffect(() => setSel(taskIds), [open, taskIds]);
  return (
    <Sheet open={open} onClose={onClose} title="Elegir tareas">
      {tasks.length ? (
        <div className="list">
          {tasks.map((t) => {
            const on = sel.includes(t.id);
            return (
              <button
                key={t.id}
                className={`agenda-row selectable ${on ? 'selected' : ''}`}
                aria-pressed={on}
                onClick={() => setSel(on ? sel.filter((x) => x !== t.id) : [...sel, t.id])}
              >
                <CheckCircle done={on} color={COLOR} />
                <span className="agenda-main">
                  <span className="agenda-title">{t.title}</span>
                  {t.date && <span className="agenda-sub">{fmtMedDate(t.date)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <Empty>No hay tareas pendientes.</Empty>
      )}
      <button
        className="btn primary block"
        onClick={() => {
          attach(sel);
          onClose();
        }}
      >
        Listo
      </button>
    </Sheet>
  );
}

function PomodoroPage() {
  const p = usePomodoro();
  const tasksOn = useIsEnabled('tasks');
  const { tasks, toggle } = useTasks();
  const [picking, setPicking] = useState(false);
  const [settings, setSettings] = useState(false);
  useNow(Boolean(p.endsAt));

  const total = p.durations[p.mode] * 60;
  const left = p.endsAt ? (p.endsAt - Date.now()) / 1000 : (p.pausedLeft ?? total);
  const status = p.endsAt ? (p.mode === 'focus' ? 'Enfocado' : 'Descansando') : p.pausedLeft !== null ? 'En pausa' : 'Preparado';
  const attached = p.taskIds.map((id) => tasks.find((t) => t.id === id)).filter((t) => t && !t.done);

  return (
    <div className="page">
      <TopBar
        title="Pomodoro"
        actions={
          <RoundBtn label="Ajustes" onClick={() => setSettings(true)}>
            <Settings size={22} />
          </RoundBtn>
        }
      />
      <Segmented
        big
        label="Modo del temporizador"
        value={p.mode}
        onChange={p.setMode}
        options={(['focus', 'short', 'long'] as Mode[]).map((m) => ({ value: m, label: LABEL[m], sub: `${p.durations[m]}m` }))}
      />

      <Ring progress={1 - left / total}>
        <span className="ring-label">{LABEL[p.mode]}</span>
        <span className="ring-time">{fmtDuration(left)}</span>
        <span className="muted">{status}</span>
      </Ring>
      {p.sessions > 0 && <p className="muted small center-text">🍅 {p.sessions} sesiones completadas</p>}

      <div className="grid-2">
        {p.endsAt ? (
          <button className="btn outline-pill" onClick={p.pause}>
            <Pause size={22} fill="currentColor" /> Pausa
          </button>
        ) : (
          <button className="btn outline-pill" onClick={p.start}>
            <Play size={22} fill="currentColor" /> {p.pausedLeft !== null ? 'Seguir' : 'Empezar'}
          </button>
        )}
        <button className="btn outline-pill" onClick={p.reset} disabled={!p.endsAt && p.pausedLeft === null}>
          <RotateCcw size={22} /> Reiniciar
        </button>
      </div>

      {tasksOn && (
        <>
          <div className="section-title row between">
            <h2>
              <KIND_META.task.icon size={22} /> Tareas <span className="muted">{attached.length || ''}</span>
            </h2>
            <button className="btn outline-pill small" onClick={() => setPicking(true)}>
              <CirclePlus size={18} /> Elegir tareas
            </button>
          </div>
          {attached.length ? (
            <div className="list">
              {attached.map((t) => (
                <div key={t!.id} className="agenda-row">
                  <span className="agenda-main">
                    <span className="agenda-title">{t!.title}</span>
                    <span className="agenda-sub">
                      {[t!.date && `Vence ${fmtMedDate(t!.date)}`, t!.time, t!.tag, t!.priority ? `Prioridad ${PRIORITY_LABELS[t!.priority].toLowerCase()}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <button className="icon-btn" onClick={() => p.detach(t!.id)} aria-label={`Quitar ${t!.title} del enfoque`}>
                    <X size={20} />
                  </button>
                  <CheckCircle
                    color="var(--muted)"
                    label={t!.title}
                    onClick={() => {
                      toggle(t!.id);
                      p.detach(t!.id);
                      cheer();
                    }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <Empty>Elige en qué vas a trabajar. Una cosa a la vez.</Empty>
          )}
          <TaskPicker open={picking} onClose={() => setPicking(false)} />
        </>
      )}

      <Sheet open={settings} onClose={() => setSettings(false)} title="Duraciones">
        <div className="grid-3">
          {(['focus', 'short', 'long'] as Mode[]).map((m) => (
            <Field key={m} label={`${LABEL[m]} (min)`}>
              <input type="number" min={1} value={p.durations[m]} onChange={(e) => p.setDuration(m, Number(e.target.value))} />
            </Field>
          ))}
        </div>
        <button className="btn primary block" onClick={() => setSettings(false)}>
          Listo
        </button>
      </Sheet>
    </div>
  );
}

export const pomodoroModule: ModuleDefinition = {
  id: 'pomodoro',
  name: 'Pomodoro',
  icon: Timer,
  color: COLOR,
  description: 'Temporizador de enfoque con pausas cortas y largas. Asocia tareas a tu sesión.',
  Page: PomodoroPage,
  Background: PomodoroTicker,
};
