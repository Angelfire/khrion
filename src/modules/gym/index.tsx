import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Dumbbell, Repeat, Trash, X } from 'lucide-react';
import type { AgendaItem, ModuleDefinition } from '../../core/types';
import { fmtDuration, fmtShortDay, todayISO, uid } from '../../core/date';
import { CheckCircle, ConfirmButton, Empty, TopBar } from '../../core/ui';
import { notify, toast } from '../../core/toast';
import { navigate } from '../../core/appStore';

interface GymSet {
  id: string;
  reps: number;
  weight: number;
  done: boolean;
}
interface Exercise {
  id: string;
  name: string;
  sets: GymSet[];
}
interface Workout {
  id: string;
  name: string;
  date: string;
  startedAt: number;
  finishedAt?: number;
  exercises: Exercise[];
}

interface GymState {
  workouts: Workout[];
  activeId: string | null;
  start: (name: string, templateId?: string) => void;
  addExercise: (name: string) => void;
  removeExercise: (exId: string) => void;
  addSet: (exId: string) => void;
  updateSet: (exId: string, setId: string, patch: Partial<GymSet>) => void;
  removeSet: (exId: string, setId: string) => void;
  finish: () => void;
  discard: () => void;
  removeWorkout: (id: string) => void;
}

const lastSetFor = (workouts: Workout[], name: string): GymSet | undefined => {
  for (const w of [...workouts].reverse()) {
    const ex = w.exercises.find((e) => e.name.toLowerCase() === name.toLowerCase());
    const s = ex?.sets.filter((x) => x.done).at(-1) ?? ex?.sets.at(-1);
    if (s) return s;
  }
};

const newSet = (from?: GymSet): GymSet => ({ id: uid(), reps: from?.reps ?? 10, weight: from?.weight ?? 0, done: false });

const useGym = create<GymState>()(
  persist(
    (set, get) => {
      const mapActive = (fn: (w: Workout) => Workout) =>
        set((s) => ({ workouts: s.workouts.map((w) => (w.id === s.activeId ? fn(w) : w)) }));
      const mapEx = (exId: string, fn: (e: Exercise) => Exercise) =>
        mapActive((w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === exId ? fn(e) : e)) }));

      return {
        workouts: [],
        activeId: null,
        start: (name, templateId) => {
          const tpl = get().workouts.find((w) => w.id === templateId);
          const w: Workout = {
            id: uid(),
            name: name || tpl?.name || 'Entrenamiento',
            date: todayISO(),
            startedAt: Date.now(),
            exercises:
              tpl?.exercises.map((e) => ({
                id: uid(),
                name: e.name,
                sets: e.sets.map((s) => newSet(s)),
              })) ?? [],
          };
          set((s) => ({ workouts: [...s.workouts, w], activeId: w.id }));
        },
        addExercise: (name) => {
          const last = lastSetFor(get().workouts, name);
          mapActive((w) => ({ ...w, exercises: [...w.exercises, { id: uid(), name, sets: [newSet(last)] }] }));
        },
        removeExercise: (exId) => mapActive((w) => ({ ...w, exercises: w.exercises.filter((e) => e.id !== exId) })),
        addSet: (exId) => mapEx(exId, (e) => ({ ...e, sets: [...e.sets, newSet(e.sets.at(-1))] })),
        updateSet: (exId, setId, patch) =>
          mapEx(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) })),
        removeSet: (exId, setId) => mapEx(exId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) })),
        finish: () => {
          mapActive((w) => ({ ...w, finishedAt: Date.now() }));
          set({ activeId: null });
        },
        discard: () => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== s.activeId), activeId: null })),
        removeWorkout: (id) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) })),
      };
    },
    { name: 'khrion:gym' },
  ),
);

const volume = (w: Workout) =>
  w.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.done).reduce((a, s) => a + s.reps * s.weight, 0), 0);

const doneSets = (w: Workout) => w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

function useElapsed(since: number) {
  const [, setT] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setT((t) => t + 1), 1000);
    return () => clearInterval(i);
  }, []);
  return (Date.now() - since) / 1000;
}

function RestTimer({ until, onDone }: { until: number; onDone: () => void }) {
  const [, setT] = useState(0);
  useEffect(() => {
    const i = setInterval(() => {
      setT((t) => t + 1);
      if (Date.now() >= until) {
        notify('💪 Descanso terminado', '¡A por la siguiente serie!');
        onDone();
      }
    }, 500);
    return () => clearInterval(i);
  }, [until, onDone]);
  return (
    <div className="banner rest">
      😮‍💨 Descanso: <strong>{fmtDuration((until - Date.now()) / 1000)}</strong>
      <button className="btn small ghost" onClick={onDone}>
        Saltar
      </button>
    </div>
  );
}

function ActiveWorkout({ w }: { w: Workout }) {
  const { workouts, addExercise, removeExercise, addSet, updateSet, removeSet, finish, discard } = useGym();
  const elapsed = useElapsed(w.startedAt);
  const [exName, setExName] = useState('');
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const known = useMemo(
    () => [...new Set(workouts.flatMap((x) => x.exercises.map((e) => e.name)))].sort(),
    [workouts],
  );

  return (
    <div className="page">
      <TopBar
        title={w.name}
        actions={
          <ConfirmButton
            className="btn ghost danger small"
            title="¿Descartar este entrenamiento?"
            description="Las series de esta sesión no se guardarán."
            confirmLabel="Descartar"
            onConfirm={discard}
          >
            Descartar
          </ConfirmButton>
        }
      />
      <div className="row between">
        <span className="muted">En curso · {fmtDuration(elapsed)} · {doneSets(w)} series</span>
        <button
              className="btn success"
              onClick={() => {
                const vol = volume(w);
                finish();
                toast(`💪 ¡Entrenamiento terminado! ${vol ? `${vol.toLocaleString('es')} kg de volumen` : ''}`);
              }}
            >
              Terminar
            </button>
      </div>

      {restUntil && <RestTimer until={restUntil} onDone={() => setRestUntil(null)} />}

      {w.exercises.map((e) => (
        <section key={e.id} className="card">
          <div className="card-head">
            <h3>{e.name}</h3>
            <button className="icon-btn" onClick={() => removeExercise(e.id)} aria-label="Quitar ejercicio">
              <X size={20} />
            </button>
          </div>
          <div className="sets">
            <div className="set-row head">
              <span>#</span>
              <span>kg</span>
              <span>reps</span>
              <span />
              <span />
            </div>
            {e.sets.map((s, i) => (
              <div key={s.id} className={`set-row ${s.done ? 'done' : ''}`}>
                <span className="muted">{i + 1}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.5}
                  value={s.weight}
                  onChange={(ev) => updateSet(e.id, s.id, { weight: Number(ev.target.value) })}
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={s.reps}
                  onChange={(ev) => updateSet(e.id, s.id, { reps: Number(ev.target.value) })}
                />
                <CheckCircle
                  done={s.done}
                  color="#7c5cd6"
                  label={`${e.name}: serie ${i + 1}`}
                  onClick={() => {
                    updateSet(e.id, s.id, { done: !s.done });
                    if (!s.done) setRestUntil(Date.now() + 90_000);
                  }}
                />
                <button className="icon-btn" onClick={() => removeSet(e.id, s.id)} aria-label="Quitar serie">
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
          <button className="btn small ghost" onClick={() => addSet(e.id)}>
            + Serie
          </button>
        </section>
      ))}

      <form
        className="quick-add"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!exName.trim()) return;
          addExercise(exName.trim());
          setExName('');
        }}
      >
        <input list="gym-exercises" placeholder="Agregar ejercicio (ej. Sentadilla)" aria-label="Agregar ejercicio" value={exName} onChange={(e) => setExName(e.target.value)} />
        <datalist id="gym-exercises">
          {known.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <button className="btn primary" disabled={!exName.trim()}>
          Agregar
        </button>
      </form>
    </div>
  );
}

function GymPage() {
  const { workouts, activeId, start, removeWorkout } = useGym();
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const active = workouts.find((w) => w.id === activeId);
  if (active) return <ActiveWorkout w={active} />;

  const history = workouts.filter((w) => w.finishedAt).reverse();
  const templates = history.filter((w, i, arr) => arr.findIndex((x) => x.name === w.name) === i).slice(0, 4);

  const prs = new Map<string, number>();
  for (const w of history)
    for (const e of w.exercises)
      for (const s of e.sets) if (s.done) prs.set(e.name, Math.max(prs.get(e.name) ?? 0, s.weight));

  return (
    <div className="page">
      <TopBar title="Gym" />
      <p className="muted">Registra sin pensar: repite tu último entreno con un toque.</p>

      <section className="card stack">
        <h3>Empezar</h3>
        {templates.length > 0 && (
          <div className="row wrap">
            {templates.map((t) => (
              <button key={t.id} className="chip" onClick={() => start('', t.id)}>
                <Repeat size={14} /> {t.name}
              </button>
            ))}
          </div>
        )}
        <form
          className="quick-add"
          onSubmit={(e) => {
            e.preventDefault();
            start(name.trim());
            setName('');
          }}
        >
          <input placeholder="Nombre (opcional)" aria-label="Nombre del entreno (opcional)" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn primary">{templates.length ? 'Empezar nuevo' : 'Empezar entreno'}</button>
        </form>
      </section>

      <section className="card">
        <h3>Historial</h3>
        {history.length ? (
          <ul className="list">
            {history.slice(0, 30).map((w) => (
              <li key={w.id} className="history-item">
                <button className="history-head" onClick={() => setOpen(open === w.id ? null : w.id)}>
                  <strong>{w.name}</strong>
                  <span className="muted small">
                    {fmtShortDay(w.date)} · {w.exercises.length} ejercicios · {volume(w).toLocaleString('es')} kg
                    {w.finishedAt && ` · ${Math.round((w.finishedAt - w.startedAt) / 60000)} min`}
                  </span>
                </button>
                {open === w.id && (
                  <div className="history-body">
                    {w.exercises.map((e) => (
                      <div key={e.id} className="small">
                        <strong>{e.name}:</strong>{' '}
                        {e.sets
                          .filter((s) => s.done)
                          .map((s) => `${s.weight}×${s.reps}`)
                          .join(', ') || '—'}
                      </div>
                    ))}
                    <div className="row">
                      <button className="btn small" onClick={() => start('', w.id)}>
                        <Repeat size={14} /> Repetir
                      </button>
                      <ConfirmButton
                        className="btn small ghost danger"
                        title="¿Borrar este entrenamiento?"
                        description="Se quitará de tu historial. No se puede deshacer."
                        confirmLabel="Borrar"
                        onConfirm={() => removeWorkout(w.id)}
                      >
                        <Trash size={14} /> Borrar
                      </ConfirmButton>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Tu primer entrenamiento aparecerá aquí.</Empty>
        )}
      </section>

      {prs.size > 0 && (
        <section className="card">
          <h3>🏆 Récords (peso máx.)</h3>
          <ul className="pr-list">
            {[...prs].sort((a, b) => a[0].localeCompare(b[0])).map(([n, kg]) => (
              <li key={n}>
                <span>{n}</span>
                <strong>{kg} kg</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export const gymModule: ModuleDefinition = {
  id: 'gym',
  name: 'Gym',
  icon: Dumbbell,
  color: '#7c5cd6',
  description: 'Series, pesos y repeticiones. Descanso automático, récords y "repetir último entreno".',
  Page: GymPage,
  agenda: {
    subscribe: (l) => useGym.subscribe(l),
    getItems: (date) => {
      const { workouts, activeId } = useGym.getState();
      return workouts
        .filter((w) => w.date === date && (w.finishedAt || w.id === activeId))
        .map<AgendaItem>((w) => ({
          id: w.id,
          moduleId: 'gym',
          kind: 'workout',
          date,
          title: w.name,
          subtitle: w.finishedAt ? `${doneSets(w)} series · ${volume(w).toLocaleString('es')} kg` : 'En curso',
          done: Boolean(w.finishedAt),
          open: () => navigate('gym'),
        }));
    },
  },
};
